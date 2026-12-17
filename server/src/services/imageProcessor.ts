import sharp, { type Metadata } from 'sharp';
import { AppError } from '../middleware/errorHandler.js';

export type PermittedImageFormat = 'jpeg' | 'png' | 'webp';

const MIME_TO_FORMAT: Record<string, PermittedImageFormat> = {
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const FORMAT_TO_MIME: Record<PermittedImageFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export interface SanitizedImageResult {
  buffer: Buffer;
  format: PermittedImageFormat;
  mimeType: string;
  size: number;
}

/**
 * Verifies actual image content by decoding with Sharp, checks that the
 * detected format is permitted and matches the declared MIME type, strips
 * EXIF/metadata, and re-encodes into a safe buffer.
 *
 * Throws safe AppError messages without exposing internal filesystem paths.
 */
export async function processAndSanitizeImage(
  inputBuffer: Buffer,
  declaredMimeType?: string,
): Promise<SanitizedImageResult> {
  if (!inputBuffer || inputBuffer.length === 0) {
    throw new AppError('Uploaded image file is empty', 400);
  }

  let metadata: Metadata;
  try {
    metadata = await sharp(inputBuffer, { failOn: 'error' }).metadata();
  } catch {
    throw new AppError(
      'Invalid or corrupted image file. Only JPEG, PNG, and WebP images are allowed',
      400,
    );
  }

  const detectedFormat = metadata.format;
  if (
    detectedFormat !== 'jpeg' &&
    detectedFormat !== 'png' &&
    detectedFormat !== 'webp'
  ) {
    throw new AppError(
      'Unsupported image format. Only JPEG, PNG, and WebP images are allowed',
      400,
    );
  }

  if (declaredMimeType) {
    const expectedFormat = MIME_TO_FORMAT[declaredMimeType.toLowerCase()];
    if (!expectedFormat || expectedFormat !== detectedFormat) {
      throw new AppError(
        'Uploaded file content does not match its declared MIME type',
        400,
      );
    }
  }

  try {
    // Re-encode without calling .withMetadata() so EXIF, IPTC, XMP, and ICC metadata are stripped
    const pipeline = sharp(inputBuffer, { failOn: 'error' }).rotate();

    let outputBuffer: Buffer;
    if (detectedFormat === 'jpeg') {
      outputBuffer = await pipeline.jpeg({ quality: 85 }).toBuffer();
    } else if (detectedFormat === 'png') {
      outputBuffer = await pipeline.png({ compressionLevel: 8 }).toBuffer();
    } else {
      outputBuffer = await pipeline.webp({ quality: 85 }).toBuffer();
    }

    return {
      buffer: outputBuffer,
      format: detectedFormat,
      mimeType: FORMAT_TO_MIME[detectedFormat],
      size: outputBuffer.length,
    };
  } catch {
    throw new AppError(
      'Invalid or corrupted image file. Unable to process image safely',
      400,
    );
  }
}
