import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { del, put } from '@vercel/blob';
import { IMAGE_EXTENSIONS, type DownloadedImage } from './image-download.ts';

/** Where the site keeps its own copies of things' pictures. */
export interface ImageStore {
  /** Stores an image under a new random name and returns its public URL. */
  save(image: DownloadedImage): Promise<string>;
  /** Deletes an image saved here, by its URL. Deleting one that's already gone is fine. */
  remove(url: string): Promise<void>;
}

const fileName = (image: DownloadedImage) => `${randomUUID()}.${IMAGE_EXTENSIONS[image.type]}`;

/**
 * Vercel Blob, in production: images are served from Vercel's CDN, never through the API.
 * Names are random and never reused, so they can be cached for a year.
 */
export function createBlobImageStore(token: string): ImageStore {
  return {
    async save(image) {
      const blob = await put(`things/${fileName(image)}`, image.bytes, {
        access: 'public',
        contentType: image.type,
        cacheControlMaxAge: 365 * 24 * 60 * 60,
        token,
      });
      return blob.url;
    },
    async remove(url) {
      await del(url, { token });
    },
  };
}

/**
 * A folder on disk, for development and tests: the API serves it at /images (see
 * images.routes.ts), which the web app reaches at <WEB_URL>/api/images.
 */
export function createDiskImageStore(dir: string, publicUrl: string): ImageStore {
  return {
    async save(image) {
      const name = fileName(image);
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, name), image.bytes);
      return `${publicUrl}/${name}`;
    },
    async remove(url) {
      // basename: only ever a file directly in this folder, whatever the URL says.
      await rm(join(dir, basename(new URL(url).pathname)), { force: true });
    },
  };
}
