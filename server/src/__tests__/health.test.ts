import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';

describe('Health & Readiness Probes (/api/v1/health)', () => {
  const app = createApp();
  let mongoServer: MongoMemoryServer | undefined;

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('returns 200 for /live and 503 for /ready when MongoDB is disconnected, then 200 when connected', async () => {
    await disconnectDatabase();

    const liveRes = await request(app).get('/api/v1/health/live');
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.status).toBe('ok');

    const notReadyRes = await request(app).get('/api/v1/health/ready');
    expect(notReadyRes.status).toBe(503);
    expect(notReadyRes.body.status).toBe('error');
    expect(notReadyRes.body.database).toBe('disconnected');

    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());

    const readyRes = await request(app).get('/api/v1/health/ready');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.status).toBe('ok');
    expect(readyRes.body.database).toBe('connected');
    expect(JSON.stringify(readyRes.body)).not.toContain('mongodb');
  });
});
