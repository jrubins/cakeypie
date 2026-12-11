import sharp from 'sharp';
import { ImageDownloadError, type DownloadedImage } from './image-download.ts';

/** The longest side a stored picture keeps, in pixels (the site shows them at most 288 tall). */
export const MAX_IMAGE_SIDE = 1200;

/**
 * Refuses images that would decode to more pixels than this (a small file can describe a huge
 * image). Generous for photos: 100 megapixels, more than any phone camera, counted over every
 * frame of an animation.
 */
const MAX_INPUT_PIXELS = 100_000_000;

/**
 * Shrinks a downloaded picture before it's stored: at most 1200 px on its longer side (never
 * enlarged), as WebP at quality 80, which keeps storage and transfer to a fraction of the
 * original. Animated GIFs stay animated. Photos are turned the right way up (EXIF orientation),
 * and their metadata, such as camera and GPS location, is dropped.
 */
export async function shrinkImage(image: DownloadedImage): Promise<DownloadedImage> {
  try {
    const bytes = await sharp(image.bytes, {
      animated: image.type === 'image/gif' || image.type === 'image/webp',
      limitInputPixels: MAX_INPUT_PIXELS,
    })
      .rotate()
      .resize({
        width: MAX_IMAGE_SIDE,
        height: MAX_IMAGE_SIDE,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 80 })
      .toBuffer();
    return { bytes, type: 'image/webp' };
  } catch {
    throw new ImageDownloadError("Couldn't read that image: it may be damaged, or too large");
  }
}
