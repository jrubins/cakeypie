import { lookup as dnsLookup, type LookupAddress, type LookupOptions } from 'node:dns';
import { request as httpsRequest } from 'node:https';
import type { IncomingHttpHeaders } from 'node:http';
import { BlockList, isIP } from 'node:net';
import { MAX_IMAGE_BYTES } from '@app/shared';
import { HttpError } from '../../lib/http-error.ts';

/** The image types we keep, with the file extension each is stored under. */
export const IMAGE_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
} as const;
export type ImageType = keyof typeof IMAGE_EXTENSIONS;

export interface DownloadedImage {
  bytes: Buffer;
  type: ImageType;
}

/** Downloads the image at a URL someone gave us. Throws `ImageDownloadError` on any failure. */
export type ImageDownloader = (url: string) => Promise<DownloadedImage>;

/** Why an image couldn't be used: shown to whoever gave the URL (a person or Claude). */
export class ImageDownloadError extends HttpError {
  constructor(message: string) {
    super(422, 'image_unavailable', message);
    this.name = 'ImageDownloadError';
  }
}

const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 15_000;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

// Addresses an image URL may never reach: private networks, loopback, link-local (cloud
// metadata services live at 169.254.169.254), carrier-grade NAT, multicast, reserved and
// documentation ranges, and IPv6 forms that embed an IPv4 address (NAT64, 6to4, Teredo),
// which could otherwise smuggle a private one past the IPv4 rules. (BlockList checks
// IPv4-mapped addresses, ::ffff:a.b.c.d, against the IPv4 rules itself.)
const blocked = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
  ['::', 127], // unspecified and loopback
  ['64:ff9b::', 96], // NAT64
  ['64:ff9b:1::', 48], // local-use NAT64
  ['100::', 64], // discard
  ['2001::', 23], // IETF protocol assignments, including Teredo
  ['2001:db8::', 32], // documentation
  ['2002::', 16], // 6to4
  ['fc00::', 7], // unique local
  ['fe80::', 10], // link-local
  ['fec0::', 10], // site-local (deprecated)
  ['ff00::', 8], // multicast
] as const) {
  blocked.addSubnet(network, prefix, 'ipv6');
}

/** Whether an IP address is on the public internet, so the API may connect to it. */
export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return false;
  return !blocked.check(address, family === 4 ? 'ipv4' : 'ipv6');
}

/** The image type the bytes really are (from their first bytes, not what the server says). */
export function sniffImageType(bytes: Buffer): ImageType | null {
  const starts = (signature: number[], offset = 0) =>
    signature.every((byte, i) => bytes[offset + i] === byte);
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (starts([0x47, 0x49, 0x46, 0x38]) && (bytes[4] === 0x37 || bytes[4] === 0x39)) {
    return 'image/gif';
  }
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) {
    return 'image/webp';
  }
  return null;
}

/** One HTTP response, before its body is read. */
export interface FetchedResponse {
  status: number;
  headers: IncomingHttpHeaders;
  body: AsyncIterable<Buffer> | Iterable<Buffer>;
}

/** Makes one GET request (no redirects followed). Swappable in tests. */
export type FetchOnce = (url: URL, signal: AbortSignal) => Promise<FetchedResponse>;

type LookupCallback = (
  error: NodeJS.ErrnoException | null,
  address: string | LookupAddress[],
  family?: number,
) => void;

/** Resolves a name to all of its addresses (dns.lookup with `all: true`). */
export type ResolveAll = (
  hostname: string,
  options: LookupOptions,
  callback: (error: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void,
) => void;

/**
 * A DNS lookup that refuses names resolving to any non-public address. It runs when the
 * connection is made, so the address checked is the address connected to: a name can't pass
 * the check and then resolve somewhere else (DNS rebinding).
 */
export function publicOnlyLookup(
  resolve: ResolveAll = (hostname, options, callback) =>
    dnsLookup(hostname, { ...options, all: true }, callback),
): (hostname: string, options: LookupOptions, callback: LookupCallback) => void {
  return (hostname, options, callback) => {
    resolve(hostname, options, (error, addresses) => {
      if (error) return callback(error, []);
      const first = addresses[0];
      if (!first) return callback(new ImageDownloadError(`${hostname} has no address`), []);
      if (!addresses.every((a) => isPublicAddress(a.address))) {
        return callback(
          new ImageDownloadError(
            'Image URLs must be on the public internet, not a private address',
          ),
          [],
        );
      }
      if (options.all) return callback(null, addresses);
      callback(null, first.address, first.family);
    });
  };
}

/** The real request: HTTPS only, connecting only to public addresses. */
export const fetchOnce: FetchOnce = (url, signal) =>
  new Promise((resolve, reject) => {
    const req = httpsRequest(url, {
      method: 'GET',
      signal,
      lookup: publicOnlyLookup(),
      headers: { accept: Object.keys(IMAGE_EXTENSIONS).join(', '), 'user-agent': 'CakeyPie/1.0' },
    });
    req.on('response', (res) =>
      resolve({ status: res.statusCode ?? 0, headers: res.headers, body: res }),
    );
    req.on('error', reject);
    req.end();
  });

/** Refuses URLs the API must not request: only https on the standard port, no credentials. */
function checkUrl(url: URL) {
  if (url.protocol !== 'https:') throw new ImageDownloadError('Image URLs must use https');
  if (url.username || url.password) {
    throw new ImageDownloadError('Image URLs must not contain a username or password');
  }
  if (url.port !== '' && url.port !== '443') {
    throw new ImageDownloadError('Image URLs must use the standard https port');
  }
  // A literal IP address never goes through the DNS lookup, so check it here.
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) !== 0 && !isPublicAddress(host)) {
    throw new ImageDownloadError(
      'Image URLs must be on the public internet, not a private address',
    );
  }
}

async function readBody(body: FetchedResponse['body'], limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of body) {
    size += chunk.length;
    if (size > limit) throw new ImageDownloadError('The image is larger than 10 MB');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Builds the downloader: follows up to five redirects, checking every hop like the first,
 * reads at most 10 MB, gives up after 15 seconds, and keeps only JPEG, PNG, WebP and GIF
 * (judged by the bytes themselves).
 */
export function createImageDownloader(fetch: FetchOnce = fetchOnce): ImageDownloader {
  return async (input) => {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let url: URL;
    try {
      url = new URL(input);
    } catch {
      throw new ImageDownloadError('That is not a valid URL');
    }
    try {
      for (let redirects = 0; ; redirects++) {
        checkUrl(url);
        const res = await fetch(url, signal);
        const location = res.headers.location;
        if (REDIRECT_STATUSES.has(res.status) && location) {
          if (redirects === MAX_REDIRECTS) throw new ImageDownloadError('Too many redirects');
          url = new URL(location, url);
          continue;
        }
        if (res.status < 200 || res.status > 299) {
          throw new ImageDownloadError(`The image URL answered with HTTP ${res.status}`);
        }
        if (Number(res.headers['content-length'] ?? 0) > MAX_IMAGE_BYTES) {
          throw new ImageDownloadError('The image is larger than 10 MB');
        }
        const bytes = await readBody(res.body, MAX_IMAGE_BYTES);
        const type = sniffImageType(bytes);
        if (!type) throw new ImageDownloadError('That is not a JPEG, PNG, WebP or GIF image');
        return { bytes, type };
      }
    } catch (error) {
      if (error instanceof ImageDownloadError) throw error;
      if (signal.aborted) throw new ImageDownloadError('The image took too long to download');
      const code = error instanceof Error && 'code' in error ? String(error.code) : undefined;
      throw new ImageDownloadError(
        `Couldn't download the image${code ? ` (${code})` : ''}: check the URL`,
      );
    }
  };
}
