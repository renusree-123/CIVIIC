import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { RefreshSession, User } from '../models/index.js';
import {
  clearRevokedTokens,
  hashPassword,
  hashRefreshToken,
  REFRESH_COOKIE_NAME,
} from '../utils/auth.js';

function extractRefreshCookie(
  setCookieHeaders: string[] | string | undefined,
): string {
  const headers = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : setCookieHeaders
      ? [setCookieHeaders]
      : [];
  const match = headers.find((cookie) =>
    cookie.startsWith(`${REFRESH_COOKIE_NAME}=`),
  );
  if (!match) {
    throw new Error('Refresh cookie not found in Set-Cookie header');
  }
  return match;
}

function cookiePair(rawSetCookie: string): string {
  return rawSetCookie.split(';')[0];
}

describe('Persistent HttpOnly Refresh-Token Sessions', () => {
  let mongoServer: MongoMemoryServer;
  const app = createApp();

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([User.syncIndexes(), RefreshSession.syncIndexes()]);
  });

  beforeEach(async () => {
    clearRevokedTokens();
    const collections = mongoose.connection.collections;
    await Promise.all(
      Object.values(collections).map((collection) => collection.deleteMany({})),
    );
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  async function registerCitizen(email = 'session@example.com') {
    const passwordHash = await hashPassword('SessionPass123!');
    return User.create({
      name: 'Session Citizen',
      email,
      passwordHash,
      role: 'citizen',
    });
  }

  it('sets HttpOnly refresh cookie on login, omits refreshToken from JSON, and stores hashed session in MongoDB', async () => {
    await registerCitizen();

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'session@example.com',
      password: 'SessionPass123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTypeOf('string');
    expect(res.body.data.refreshToken).toBeUndefined();

    const rawCookie = extractRefreshCookie(res.headers['set-cookie']);
    expect(rawCookie).toContain('HttpOnly');
    expect(rawCookie).toContain('SameSite=Lax');
    expect(rawCookie).toContain('Path=/api/v1/auth');

    const rawTokenValue = cookiePair(rawCookie).split('=')[1];
    const storedSession = await RefreshSession.findOne({
      tokenHash: hashRefreshToken(rawTokenValue),
    });
    expect(storedSession).not.toBeNull();
    expect(storedSession?.tokenHash).not.toBe(rawTokenValue);
    expect(storedSession?.revokedAt).toBeNull();
  });

  it('restores a session via POST /api/v1/auth/refresh and rotates the refresh token', async () => {
    await registerCitizen();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'session@example.com',
      password: 'SessionPass123!',
    });
    const firstCookie = extractRefreshCookie(loginRes.headers['set-cookie']);

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookiePair(firstCookie));

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.user.email).toBe('session@example.com');
    expect(refreshRes.body.data.accessToken).toBeTypeOf('string');
    expect(refreshRes.body.data.refreshToken).toBeUndefined();

    const rotatedCookie = extractRefreshCookie(
      refreshRes.headers['set-cookie'],
    );
    expect(cookiePair(rotatedCookie)).not.toBe(cookiePair(firstCookie));

    // Reusing the old rotated refresh token must fail with 401
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookiePair(firstCookie));
    expect(reuseRes.status).toBe(401);
  });

  it('rejects expired refresh sessions with 401', async () => {
    await registerCitizen();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'session@example.com',
      password: 'SessionPass123!',
    });
    const cookie = extractRefreshCookie(loginRes.headers['set-cookie']);
    const rawToken = cookiePair(cookie).split('=')[1];

    await RefreshSession.updateOne(
      { tokenHash: hashRefreshToken(rawToken) },
      { $set: { expiresAt: new Date(Date.now() - 1000) } },
    );

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookiePair(cookie));

    expect(refreshRes.status).toBe(401);
  });

  it('revokes the refresh session on logout and clears the cookie', async () => {
    await registerCitizen();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'session@example.com',
      password: 'SessionPass123!',
    });
    const cookie = extractRefreshCookie(loginRes.headers['set-cookie']);
    const token = loginRes.body.data.accessToken as string;

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .set('Cookie', cookiePair(cookie));

    expect(logoutRes.status).toBe(200);
    const clearedCookie = extractRefreshCookie(logoutRes.headers['set-cookie']);
    expect(clearedCookie).toContain('Path=/api/v1/auth');
    expect(clearedCookie).toContain('HttpOnly');

    const refreshAfterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookiePair(cookie));
    expect(refreshAfterLogout.status).toBe(401);
  });

  it('rejects refresh for inactive users', async () => {
    const user = await registerCitizen();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'session@example.com',
      password: 'SessionPass123!',
    });
    const cookie = extractRefreshCookie(loginRes.headers['set-cookie']);

    await User.updateOne({ _id: user._id }, { $set: { isActive: false } });

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookiePair(cookie));

    expect(refreshRes.status).toBe(401);
  });

  it('rejects cross-origin refresh requests via CSRF origin protection', async () => {
    await registerCitizen();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'session@example.com',
      password: 'SessionPass123!',
    });
    const cookie = extractRefreshCookie(loginRes.headers['set-cookie']);

    const csrfRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://evil.example.com')
      .set('Cookie', cookiePair(cookie));

    expect(csrfRes.status).toBe(403);
  });
});
