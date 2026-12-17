import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { processAndSanitizeImage } from '../services/imageProcessor.js';
import { AppError } from './errorHandler.js';

export const MAX_ISSUE_IMAGES = 5;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: MAX_ISSUE_IMAGES,
    fileSize: MAX_IMAGE_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isMimeAllowed = ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase());
    const isExtAllowed = ALLOWED_EXTENSIONS.has(ext);

    if (!isMimeAllowed || !isExtAllowed) {
      cb(
        new AppError(
          'Invalid image type. Only JPG, JPEG, PNG, and WebP images are allowed',
          400,
        ),
      );
      return;
    }

    cb(null, true);
  },
});

/**
 * Multer middleware for uploading up to 5 issue images under the `images` field.
 * Verifies actual image content with Sharp, checks for MIME mismatches, strips
 * EXIF metadata, and re-encodes into safe buffers before downstream handlers run.
 * Passes through non-multipart JSON requests untouched.
 */
export function uploadIssueImages(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.is('multipart/form-data')) {
    next();
    return;
  }

  upload.array('images', MAX_ISSUE_IMAGES)(req, res, (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          next(
            new AppError(
              `Image exceeds maximum size of ${MAX_IMAGE_SIZE_BYTES / (1024 * 1024)} MB`,
              400,
            ),
          );
          return;
        }

        if (
          err.code === 'LIMIT_FILE_COUNT' ||
          err.code === 'LIMIT_UNEXPECTED_FILE'
        ) {
          next(
            new AppError(
              `At most ${MAX_ISSUE_IMAGES} images can be uploaded per issue`,
              400,
            ),
          );
          return;
        }

        next(new AppError('Invalid file upload request', 400));
        return;
      }

      next(err);
      return;
    }

    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) {
      next();
      return;
    }

    void Promise.all(
      files.map(async (file) => {
        const sanitized = await processAndSanitizeImage(
          file.buffer,
          file.mimetype,
        );
        file.buffer = sanitized.buffer;
        file.mimetype = sanitized.mimeType;
        file.size = sanitized.size;
      }),
    )
      .then(() => next())
      .catch((processingErr) => next(processingErr));
  });
}
