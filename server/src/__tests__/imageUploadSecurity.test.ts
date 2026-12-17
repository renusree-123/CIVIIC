import fs from 'node:fs/promises';
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import sharp from 'sharp';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Issue, User } from '../models/index.js';
import { DEFAULT_UPLOADS_DIR } from '../services/storage.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Image Upload Security (Sharp verification & sanitization)', () => {
  let mongoServer: MongoMemoryServer;
  const app = createApp();
  const createdFiles: string[] = [];

  async function createTestImage(
    format: 'jpeg' | 'png' | 'webp',
    withExif = false,
  ): Promise<Buffer> {
    let pipeline = sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: { r: 40, g: 120, b: 200 },
      },
    });

    if (withExif && format === 'jpeg') {
      pipeline = pipeline.withExif({
        IFD0: {
          Copyright: 'Test Sensitive Camera EXIF',
          Software: 'TestDevice 1.0',
        },
      });
    }

    if (format === 'jpeg') return pipeline.jpeg().toBuffer();
    if (format === 'png') return pipeline.png().toBuffer();
    return pipeline.webp().toBuffer();
  }

  async function createCitizenToken(): Promise<string> {
    const passwordHash = await hashPassword('UploadTestPass123!');
    const citizen = await User.create({
      name: 'Upload Citizen',
      email: 'upload-sec@example.com',
      passwordHash,
      role: 'citizen',
    });
    return signAccessToken(String(citizen._id), citizen.role);
  }

  function baseIssueFields(
    req: request.Test,
    token: string,
  ): request.Test {
    return req
      .set('Authorization', `Bearer ${token}`)
      .field('title', 'Upload security test issue')
      .field(
        'description',
        'Detailed description for testing image upload security.',
      )
      .field('category', 'roads')
      .field('address', '100 Security Way')
      .field('latitude', '12.9716')
      .field('longitude', '77.5946');
  }

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await User.syncIndexes();
  });

  beforeEach(async () => {
    const collections = mongoose.connection.collections;
    await Promise.all(
      Object.values(collections).map((collection) => collection.deleteMany({})),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await Promise.all(
      createdFiles.map(async (urlPath) => {
        try {
          await fs.unlink(
            path.join(DEFAULT_UPLOADS_DIR, path.basename(urlPath)),
          );
        } catch {
          // Ignore already removed files
        }
      }),
    );
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('accepts valid JPEG, PNG, and WebP images, re-encodes them, strips EXIF, and uses UUID filenames', async () => {
    const token = await createCitizenToken();
    const jpegWithExif = await createTestImage('jpeg', true);
    const pngBuffer = await createTestImage('png');
    const webpBuffer = await createTestImage('webp');

    const inputMeta = await sharp(jpegWithExif).metadata();
    expect(inputMeta.exif).toBeDefined();

    const res = await baseIssueFields(
      request(app).post('/api/v1/issues'),
      token,
    )
      .attach('images', jpegWithExif, {
        filename: '../../evil-path-attempt.jpg',
        contentType: 'image/jpeg',
      })
      .attach('images', pngBuffer, {
        filename: 'photo.png',
        contentType: 'image/png',
      })
      .attach('images', webpBuffer, {
        filename: 'photo.webp',
        contentType: 'image/webp',
      });

    expect(res.status).toBe(201);
    const images = res.body.data.issue.images as string[];
    expect(images).toHaveLength(3);
    createdFiles.push(...images);

    const uuidPattern =
      /^\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;
    for (const imgUrl of images) {
      expect(imgUrl).toMatch(uuidPattern);
    }

    // Verify EXIF metadata was stripped from the stored JPEG
    const storedJpegPath = path.join(
      DEFAULT_UPLOADS_DIR,
      path.basename(images[0]),
    );
    const storedBytes = await fs.readFile(storedJpegPath);
    const storedMeta = await sharp(storedBytes).metadata();
    expect(storedMeta.format).toBe('jpeg');
    expect(storedMeta.exif).toBeUndefined();
  });

  it('rejects non-image content renamed to .jpg without exposing filesystem paths', async () => {
    const token = await createCitizenToken();
    const fakeJpg = Buffer.from('<?php echo "malicious"; ?>', 'utf8');

    const res = await baseIssueFields(
      request(app).post('/api/v1/issues'),
      token,
    ).attach('images', fakeJpg, {
      filename: 'payload.jpg',
      contentType: 'image/jpeg',
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Invalid or corrupted image file');
    expect(res.body.message).not.toContain(DEFAULT_UPLOADS_DIR);
  });

  it('rejects MIME type mismatch (PNG bytes declared as image/jpeg)', async () => {
    const token = await createCitizenToken();
    const pngBuffer = await createTestImage('png');

    const res = await baseIssueFields(
      request(app).post('/api/v1/issues'),
      token,
    ).attach('images', pngBuffer, {
      filename: 'mismatch.jpg',
      contentType: 'image/jpeg',
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('does not match its declared MIME type');
  });

  it('rejects corrupted image bytes', async () => {
    const token = await createCitizenToken();
    const validJpeg = await createTestImage('jpeg');
    const corruptedJpeg = Buffer.concat([
      validJpeg.subarray(0, 20),
      Buffer.from([0x00, 0xff, 0x00, 0x11]),
    ]);

    const res = await baseIssueFields(
      request(app).post('/api/v1/issues'),
      token,
    ).attach('images', corruptedJpeg, {
      filename: 'corrupted.jpg',
      contentType: 'image/jpeg',
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Invalid or corrupted image file');
  });

  it('rejects unsupported file types', async () => {
    const token = await createCitizenToken();
    const gifBuffer = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 3,
        background: { r: 255, g: 0, b: 0 },
      },
    })
      .gif()
      .toBuffer();

    const res = await baseIssueFields(
      request(app).post('/api/v1/issues'),
      token,
    ).attach('images', gifBuffer, {
      filename: 'animated.gif',
      contentType: 'image/gif',
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Invalid image type');
  });

  it('rejects more than 5 images per issue', async () => {
    const token = await createCitizenToken();
    const pngBuffer = await createTestImage('png');

    const req = baseIssueFields(request(app).post('/api/v1/issues'), token);
    for (let i = 0; i < 6; i += 1) {
      req.attach('images', pngBuffer, {
        filename: `img-${i}.png`,
        contentType: 'image/png',
      });
    }

    const res = await req;
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('At most 5 images');
  });

  it('rejects files larger than 5 MB', async () => {
    const token = await createCitizenToken();
    const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024, 0xff);

    const res = await baseIssueFields(
      request(app).post('/api/v1/issues'),
      token,
    ).attach('images', oversizedBuffer, {
      filename: 'huge.jpg',
      contentType: 'image/jpeg',
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('exceeds maximum size of 5 MB');
  });

  it('cleans up stored images if issue persistence fails', async () => {
    const token = await createCitizenToken();
    const pngBuffer = await createTestImage('png');

    await fs.mkdir(DEFAULT_UPLOADS_DIR, { recursive: true });
    const filesBefore = await fs.readdir(DEFAULT_UPLOADS_DIR);

    vi.spyOn(Issue, 'create').mockRejectedValueOnce(
      new Error('Simulated database failure'),
    );

    const res = await baseIssueFields(
      request(app).post('/api/v1/issues'),
      token,
    ).attach('images', pngBuffer, {
      filename: 'cleanup.png',
      contentType: 'image/png',
    });

    expect(res.status).toBe(500);

    const filesAfter = await fs.readdir(DEFAULT_UPLOADS_DIR);
    expect(filesAfter).toEqual(filesBefore);
  });
});
