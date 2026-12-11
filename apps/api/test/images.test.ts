import { describe, expect, it } from 'vitest';
import {
  createImageDownloader,
  isPublicAddress,
  publicOnlyLookup,
  sniffImageType,
  type FetchOnce,
  type ResolveAll,
} from '../src/features/images/image-download.ts';
import sharp from 'sharp';
import { fixtureFetch, gradientPng } from '../src/features/images/image-fixtures.ts';
import { MAX_IMAGE_SIDE, shrinkImage } from '../src/features/images/image-resize.ts';

/** Fails any request that isn't to the test host: these tests never touch the network. */
const offline: FetchOnce = (url) => Promise.reject(new Error(`unexpected request to ${url.href}`));
const download = createImageDownloader(fixtureFetch(offline));

describe('isPublicAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254', // cloud metadata
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    '::',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '64:ff9b::a00:1',
    '2002:7f00:1::',
    'not an address',
  ])('refuses %s', (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(['93.184.215.14', '8.8.8.8', '2606:4700::6810:84e5'])('allows %s', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });
});

describe('sniffImageType', () => {
  it('tells the four image types from their first bytes', () => {
    expect(sniffImageType(gradientPng(2, 2))).toBe('image/png');
    expect(sniffImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffImageType(Buffer.from('GIF89a'))).toBe('image/gif');
    expect(sniffImageType(Buffer.from('RIFF\0\0\0\0WEBPVP8 '))).toBe('image/webp');
  });

  it('refuses anything else, whatever it claims to be', () => {
    expect(sniffImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(sniffImageType(Buffer.from('<!doctype html>'))).toBeNull();
    expect(sniffImageType(Buffer.alloc(0))).toBeNull();
  });
});

describe('publicOnlyLookup', () => {
  /** A DNS resolver that answers every name with these addresses. */
  const resolvingTo =
    (...addresses: string[]): ResolveAll =>
    (_hostname, _options, callback) =>
      callback(
        null,
        addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })),
      );

  const run = (addresses: string[], all: boolean) =>
    new Promise<unknown>((resolve, reject) =>
      publicOnlyLookup(resolvingTo(...addresses))('example.com', { all }, (error, address) =>
        error ? reject(error) : resolve(address),
      ),
    );

  it('passes public addresses through, in either callback form', async () => {
    await expect(run(['93.184.215.14'], false)).resolves.toBe('93.184.215.14');
    await expect(run(['93.184.215.14'], true)).resolves.toEqual([
      { address: '93.184.215.14', family: 4 },
    ]);
  });

  it('refuses a name with any private address, so the connection is never made', async () => {
    await expect(run(['93.184.215.14', '10.0.0.1'], true)).rejects.toThrow(/private address/);
    await expect(run(['127.0.0.1'], false)).rejects.toThrow(/private address/);
  });
});

describe('image downloader', () => {
  it('downloads an image', async () => {
    const image = await download('https://images.example/cake.png');
    expect(image.type).toBe('image/png');
    expect(image.bytes.equals(gradientPng())).toBe(true);
  });

  it('judges the type by the bytes, not the label', async () => {
    await expect(download('https://images.example/mislabelled.png')).resolves.toMatchObject({
      type: 'image/png',
    });
    await expect(download('https://images.example/page.html')).rejects.toThrow(
      'That is not a JPEG, PNG, WebP or GIF image',
    );
    await expect(download('https://images.example/image.svg')).rejects.toThrow(
      'That is not a JPEG, PNG, WebP or GIF image',
    );
  });

  it('follows redirects, checking each one', async () => {
    await expect(download('https://images.example/redirect')).resolves.toMatchObject({
      type: 'image/png',
    });
    await expect(download('https://images.example/to-private')).rejects.toThrow(/private address/);
    await expect(download('https://images.example/to-http')).rejects.toThrow(
      'Image URLs must use https',
    );
    await expect(download('https://images.example/redirect-loop')).rejects.toThrow(
      'Too many redirects',
    );
  });

  it('refuses images over 10 MB, even when the size is not announced', async () => {
    await expect(download('https://images.example/huge.png')).rejects.toThrow(
      'The image is larger than 10 MB',
    );
  });

  it('reports a failed download', async () => {
    await expect(download('https://images.example/missing.png')).rejects.toThrow(
      'The image URL answered with HTTP 404',
    );
  });

  it.each([
    ['http://images.example/cake.png', 'Image URLs must use https'],
    ['https://user:secret@images.example/cake.png', /username or password/],
    ['https://images.example:8443/cake.png', 'Image URLs must use the standard https port'],
    ['https://127.0.0.1/cake.png', /private address/],
    ['https://2130706433/cake.png', /private address/], // 127.0.0.1, written as a number
    ['https://[::1]/cake.png', /private address/],
    ['https://169.254.169.254/latest/meta-data', /private address/],
    ['not a url', 'That is not a valid URL'],
  ])('refuses %s without requesting it', async (url, message) => {
    await expect(download(url)).rejects.toThrow(message);
  });

  it('answers with HTTP 422 and a code', async () => {
    await expect(download('https://images.example/page.html')).rejects.toMatchObject({
      status: 422,
      code: 'image_unavailable',
    });
  });
});

describe('shrinkImage', () => {
  const size = async (bytes: Buffer) => {
    const { width, height, format } = await sharp(bytes).metadata();
    return { width, height, format };
  };

  it('fits big pictures within 1200 px, as WebP', async () => {
    const shrunk = await shrinkImage({ bytes: gradientPng(3000, 2000), type: 'image/png' });
    expect(shrunk.type).toBe('image/webp');
    expect(await size(shrunk.bytes)).toEqual({
      width: MAX_IMAGE_SIDE,
      height: 800,
      format: 'webp',
    });
  });

  it('never enlarges small ones', async () => {
    const shrunk = await shrinkImage({ bytes: gradientPng(480, 320), type: 'image/png' });
    expect(await size(shrunk.bytes)).toEqual({ width: 480, height: 320, format: 'webp' });
  });

  it('keeps animations animated, shrinking each frame', async () => {
    const frame = (red: number) =>
      sharp({
        create: { width: 2000, height: 1000, channels: 3, background: { r: red, g: 90, b: 90 } },
      })
        .png()
        .toBuffer();
    const gif = await sharp([await frame(200), await frame(40)], { join: { animated: true } })
      .gif()
      .toBuffer();

    const shrunk = await shrinkImage({ bytes: gif, type: 'image/gif' });
    const { pageHeight, pages, width } = await sharp(shrunk.bytes, { animated: true }).metadata();
    expect({ width, pageHeight, pages }).toEqual({ width: 1200, pageHeight: 600, pages: 2 });
  });

  it('refuses damaged images', async () => {
    const damaged = gradientPng().subarray(0, 60);
    await expect(shrinkImage({ bytes: damaged, type: 'image/png' })).rejects.toMatchObject({
      status: 422,
      code: 'image_unavailable',
    });
  });
});
