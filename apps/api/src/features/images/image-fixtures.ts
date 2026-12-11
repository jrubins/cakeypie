import { crc32, deflateSync } from 'node:zlib';
import { MAX_IMAGE_BYTES } from '@app/shared';
import type { FetchedResponse, FetchOnce } from './image-download.ts';

/**
 * Tests and development only (IMAGE_FIXTURES, refused in production): stands in for the
 * internet when the API downloads an image. URLs on images.example (a reserved name) answer
 * as listed below; other URLs are downloaded as usual. The real downloader runs on top, so
 * its checks (https, private addresses, redirects, size, type) are tested for real.
 */
export const FIXTURE_HOST = 'images.example';

/** A real PNG: a soft gradient, so pages with test images look like pages with photos. */
export function gradientPng(width = 480, height = 320): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1); // each row starts with filter type 0
    for (let x = 0; x < width; x++) {
      const t = (x / width + y / height) / 2;
      rows.set(
        [Math.round(244 - 30 * t), Math.round(196 - 90 * t), Math.round(150 + 20 * t)],
        row + 1 + x * 3,
      );
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const png = gradientPng();

function* chunks(...parts: Buffer[]): Iterable<Buffer> {
  for (const part of parts) yield part;
}

const ok = (body: Buffer, type: string): FetchedResponse => ({
  status: 200,
  headers: { 'content-type': type, 'content-length': String(body.length) },
  body: chunks(body),
});

const redirect = (location: string): FetchedResponse => ({
  status: 302,
  headers: { location },
  body: chunks(),
});

const fixtures: Record<string, () => FetchedResponse> = {
  '/cake.png': () => ok(png, 'image/png'),
  // A server claiming the wrong type doesn't matter: the bytes decide.
  '/mislabelled.png': () => ok(png, 'text/plain'),
  '/redirect': () => redirect('/cake.png'),
  '/redirect-loop': () => redirect('/redirect-loop'),
  '/to-private': () => redirect('https://127.0.0.1/cake.png'),
  '/to-http': () => redirect('http://images.example/cake.png'),
  '/page.html': () => ok(Buffer.from('<!doctype html><title>Not an image</title>'), 'text/html'),
  '/image.svg': () => ok(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml'),
  // Too big, without saying so up front: the limit applies while reading.
  '/huge.png': () => ({
    status: 200,
    headers: { 'content-type': 'image/png' },
    body: chunks(png, Buffer.alloc(MAX_IMAGE_BYTES)),
  }),
  '/missing.png': () => ({ status: 404, headers: {}, body: chunks() }),
};

/** Answers images.example with the fixtures above, and passes every other URL to `fallback`. */
export function fixtureFetch(fallback: FetchOnce): FetchOnce {
  return (url, signal) => {
    if (url.hostname !== FIXTURE_HOST) return fallback(url, signal);
    const fixture = fixtures[url.pathname];
    return Promise.resolve(fixture ? fixture() : { status: 404, headers: {}, body: chunks() });
  };
}
