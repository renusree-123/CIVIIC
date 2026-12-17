import http from 'node:http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Department, Issue, Notification, User } from '../models/index.js';
import { notificationStreamManager } from '../services/notificationStreamManager.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

function openSseClient(
  baseUrl: string,
  token: string,
): {
  events: string[];
  close: () => void;
  waitForText: (needle: string, timeoutMs?: number) => Promise<void>;
} {
  const controller = new AbortController();
  const events: string[] = [];

  const done = (async () => {
    const res = await fetch(`${baseUrl}/api/v1/notifications/stream`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'text/event-stream',
      },
      signal: controller.signal,
    });
    if (!res.body) return;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    try {
      while (true) {
        const { value, done: streamDone } = await reader.read();
        if (streamDone) break;
        events.push(decoder.decode(value, { stream: true }));
      }
    } catch {
      // Aborted on close
    }
  })();
  void done;

  const waitForText = async (needle: string, timeoutMs = 4000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (events.join('').includes(needle)) return;
      await new Promise((r) => setTimeout(r, 25));
    }
    throw new Error(
      `Timed out waiting for "${needle}" in SSE stream. Received:\n${events.join('')}`,
    );
  };

  return {
    events,
    close: () => controller.abort(),
    waitForText,
  };
}

describe('Real-Time SSE Notifications (GET /api/v1/notifications/stream)', () => {
  let mongoServer: MongoMemoryServer;
  let server: http.Server;
  let baseUrl: string;
  const app = createApp();

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([
      User.syncIndexes(),
      Department.syncIndexes(),
      Issue.syncIndexes(),
      Notification.syncIndexes(),
    ]);

    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind test HTTP server');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  beforeEach(async () => {
    const collections = mongoose.connection.collections;
    await Promise.all(
      Object.values(collections).map((collection) => collection.deleteMany({})),
    );
  });

  afterEach(() => {
    notificationStreamManager.closeAll();
    notificationStreamManager.resetHeartbeatIntervalMs();
  });

  afterAll(async () => {
    notificationStreamManager.closeAll();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('rejects unauthenticated SSE connections with 401', async () => {
    const res = await request(app).get('/api/v1/notifications/stream');
    expect(res.status).toBe(401);
  });

  it('streams connected, heartbeat, and user-isolated notification events, and cleans up on disconnect and shutdown', async () => {
    notificationStreamManager.setHeartbeatIntervalMs(40);
    const passwordHash = await hashPassword('SsePass123!');

    const [citizen, admin, otherCitizen] = await Promise.all([
      User.create({
        name: 'Asha Citizen',
        email: 'asha-sse@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Meera Admin',
        email: 'meera-sse@civiic.gov',
        passwordHash,
        role: 'admin',
      }),
      User.create({
        name: 'Other Citizen',
        email: 'other-sse@example.com',
        passwordHash,
        role: 'citizen',
      }),
    ]);

    const citizenToken = signAccessToken(String(citizen._id), citizen.role);
    const adminToken = signAccessToken(String(admin._id), admin.role);
    const otherToken = signAccessToken(
      String(otherCitizen._id),
      otherCitizen.role,
    );

    const adminStream = openSseClient(baseUrl, adminToken);
    const otherStream = openSseClient(baseUrl, otherToken);

    await adminStream.waitForText('event: connected');
    await otherStream.waitForText('event: connected');
    expect(notificationStreamManager.getConnectionCount()).toBe(2);

    // Wait for heartbeat
    await adminStream.waitForText('event: heartbeat');

    // Citizen submits complaint -> only admin receives notification event
    const createRes = await request(app)
      .post('/api/v1/issues')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        title: 'Flooded underpass',
        description: 'Water accumulation blocking traffic.',
        category: 'roads',
        priority: 'high',
        location: { address: 'Underpass 2', latitude: 12.97, longitude: 77.59 },
      });
    expect(createRes.status).toBe(201);

    await adminStream.waitForText('event: notification');
    const adminOutput = adminStream.events.join('');
    expect(adminOutput).toContain('New Complaint Submitted');
    expect(adminOutput).toContain('"unreadCount":1');

    // Other citizen did NOT receive admin's notification
    expect(otherStream.events.join('')).not.toContain('New Complaint Submitted');

    // Disconnecting otherStream cleans up its connection
    otherStream.close();
    await new Promise((r) => setTimeout(r, 60));
    expect(notificationStreamManager.getConnectionCount(String(otherCitizen._id))).toBe(0);
    expect(notificationStreamManager.getConnectionCount(String(admin._id))).toBe(1);

    // Graceful server shutdown closes all remaining connections
    notificationStreamManager.closeAll();
    expect(notificationStreamManager.getConnectionCount()).toBe(0);
    adminStream.close();
  });
});
