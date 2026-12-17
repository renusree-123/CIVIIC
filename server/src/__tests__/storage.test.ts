import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import {
  LocalDiskStorageProvider,
  MongoStorageProvider,
} from '../services/storage.js';

describe('LocalDiskStorageProvider', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(
      tempDirs.map((dir) => fs.rm(dir, { recursive: true, force: true })),
    );
    tempDirs.length = 0;
  });

  it('persists files across provider restarts, preserves /uploads URLs, and deletes safely', async () => {
    const uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'civiic-store-'));
    tempDirs.push(uploadDir);

    const provider1 = new LocalDiskStorageProvider(uploadDir);
    const sampleBuffer = Buffer.from('sanitized-image-bytes');

    const stored = await provider1.saveFile({
      mimetype: 'image/png',
      size: sampleBuffer.length,
      buffer: sampleBuffer,
    } as Express.Multer.File);

    expect(stored.key).toMatch(/^[0-9a-f-]+\.png$/);
    expect(stored.url).toBe(`/uploads/${stored.key}`);
    expect(provider1.getPublicUrl(stored.key)).toBe(stored.url);

    // Simulate backend restart with a fresh provider pointing to the same persistent directory
    const provider2 = new LocalDiskStorageProvider(uploadDir);
    const persistedBytes = await fs.readFile(path.join(uploadDir, stored.key));
    expect(persistedBytes).toEqual(sampleBuffer);

    await provider2.deleteFile(stored.key);
    await expect(
      fs.access(path.join(uploadDir, stored.key)),
    ).rejects.toThrow();

    // Deleting a non-existent key should be idempotent
    await expect(provider2.deleteFile(stored.key)).resolves.toBeUndefined();
  });
});

describe('MongoStorageProvider', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create({
      instance: { launchTimeout: 30000 },
    });
    await connectDatabase(mongoServer.getUri());
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('persists, retrieves, and deletes image buffers in MongoDB', async () => {
    const provider = new MongoStorageProvider();
    const sampleBuffer = Buffer.from('mongo-sanitized-image-bytes');

    const stored = await provider.saveFile({
      mimetype: 'image/webp',
      size: sampleBuffer.length,
      buffer: sampleBuffer,
    } as Express.Multer.File);

    expect(stored.key).toMatch(/^[0-9a-f-]+\.webp$/);
    expect(stored.url).toBe(`/uploads/${stored.key}`);

    const { MediaFile } = await import('../models/MediaFile.js');
    const saved = await MediaFile.findOne({ key: stored.key });
    expect(saved).not.toBeNull();
    expect(saved?.mimeType).toBe('image/webp');
    expect(Buffer.from(saved!.data)).toEqual(sampleBuffer);

    await provider.deleteFile(stored.key);
    const afterDelete = await MediaFile.findOne({ key: stored.key });
    expect(afterDelete).toBeNull();
  });
});
