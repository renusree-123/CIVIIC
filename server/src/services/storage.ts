import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { MediaFile } from '../models/MediaFile.js';

export interface StoredFile {
  key: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface StorageProvider {
  saveFile(file: Express.Multer.File): Promise<StoredFile>;
  deleteFile(key: string): Promise<void>;
  getPublicUrl(key: string): string;
}

const MIME_TO_EXTENSION: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const DEFAULT_UPLOADS_DIR = env.UPLOADS_DIR
  ? path.resolve(env.UPLOADS_DIR)
  : path.resolve(process.cwd(), 'uploads');

/**
 * Local disk storage provider that persists sanitized images under `uploads/`
 * using safe UUID-based filenames and exposes them under `/uploads/<filename>`.
 */
export class LocalDiskStorageProvider implements StorageProvider {
  private readonly baseDir: string;

  constructor(baseDir = DEFAULT_UPLOADS_DIR) {
    this.baseDir = baseDir;
  }

  async saveFile(file: Express.Multer.File): Promise<StoredFile> {
    await fs.mkdir(this.baseDir, { recursive: true });

    const ext = MIME_TO_EXTENSION[file.mimetype] ?? '.jpg';
    const key = `${crypto.randomUUID()}${ext}`;
    const targetPath = path.join(this.baseDir, key);

    try {
      await fs.writeFile(targetPath, file.buffer);
    } catch (err) {
      await this.deleteFile(key);
      throw err;
    }

    return {
      key,
      url: this.getPublicUrl(key),
      mimeType: file.mimetype,
      size: file.size,
    };
  }

  async deleteFile(key: string): Promise<void> {
    const safeKey = path.basename(key);
    const targetPath = path.join(this.baseDir, safeKey);
    try {
      await fs.unlink(targetPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err;
      }
    }
  }

  getPublicUrl(key: string): string {
    return `/uploads/${path.basename(key)}`;
  }
}

/**
 * MongoDB-backed storage provider for serverless deployments where the local
 * container filesystem is read-only or ephemeral.
 */
export class MongoStorageProvider implements StorageProvider {
  async saveFile(file: Express.Multer.File): Promise<StoredFile> {
    const ext = MIME_TO_EXTENSION[file.mimetype] ?? '.jpg';
    const key = `${crypto.randomUUID()}${ext}`;

    await MediaFile.create({
      key,
      mimeType: file.mimetype,
      size: file.size,
      data: file.buffer,
    });

    return {
      key,
      url: this.getPublicUrl(key),
      mimeType: file.mimetype,
      size: file.size,
    };
  }

  async deleteFile(key: string): Promise<void> {
    const safeKey = path.basename(key);
    await MediaFile.deleteOne({ key: safeKey });
  }

  getPublicUrl(key: string): string {
    return `/uploads/${path.basename(key)}`;
  }
}

export const isMongoStorageEnabled =
  process.env.STORAGE_PROVIDER === 'mongodb' ||
  (process.env.VERCEL === '1' && !env.UPLOADS_DIR);

export const storageProvider: StorageProvider = isMongoStorageEnabled
  ? new MongoStorageProvider()
  : new LocalDiskStorageProvider();
