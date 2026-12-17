import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { RefreshSession, User } from '../models/index.js';
import {
  hashPassword,
  REFRESH_COOKIE_NAME,
  signAccessToken,
  verifyPassword,
} from '../utils/auth.js';

describe('Milestone B: User Profile & Password Management APIs', () => {
  let mongoServer: MongoMemoryServer;
  const app = createApp();

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([User.syncIndexes(), RefreshSession.syncIndexes()]);
  });

  beforeEach(async () => {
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

  async function seedUser(
    role: 'citizen' | 'department_staff' | 'admin' = 'citizen',
    email = 'user@example.com',
    password = 'InitialPassword123!',
  ) {
    const passwordHash = await hashPassword(password);
    const user = await User.create({
      name: 'Original Name',
      email,
      passwordHash,
      role,
      phone: '+1 555 010 1000',
      isActive: true,
    });
    const accessToken = signAccessToken(String(user._id), user.role);
    return { user, accessToken, password };
  }

  describe('PATCH /api/v1/auth/me', () => {
    it('allows citizen, department_staff, and admin to update their own name and phone', async () => {
      const citizen = await seedUser('citizen', 'citizen@example.com');
      const staff = await seedUser('department_staff', 'staff@example.com');
      const admin = await seedUser('admin', 'admin@example.com');

      const citizenRes = await request(app)
        .patch('/api/v1/auth/me')
        .set('Authorization', `Bearer ${citizen.accessToken}`)
        .send({ name: '  Updated Citizen  ', phone: '  +1 555 999 8888  ' });

      expect(citizenRes.status).toBe(200);
      expect(citizenRes.body.status).toBe('ok');
      expect(citizenRes.body.data.user.name).toBe('Updated Citizen');
      expect(citizenRes.body.data.user.phone).toBe('+1 555 999 8888');
      expect(citizenRes.body.data.user.passwordHash).toBeUndefined();

      const clearPhoneRes = await request(app)
        .patch('/api/v1/auth/me')
        .set('Authorization', `Bearer ${staff.accessToken}`)
        .send({ phone: null });

      expect(clearPhoneRes.status).toBe(200);
      expect(clearPhoneRes.body.data.user.phone).toBeNull();
      expect(clearPhoneRes.body.data.user.role).toBe('department_staff');

      const adminRes = await request(app)
        .patch('/api/v1/auth/me')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ name: 'Admin Updated' });

      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.user.name).toBe('Admin Updated');
      expect(adminRes.body.data.user.role).toBe('admin');
    });

    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app)
        .patch('/api/v1/auth/me')
        .send({ name: 'Someone' });

      expect(res.status).toBe(401);
    });

    it('rejects empty bodies, invalid name, and invalid phone', async () => {
      const { accessToken } = await seedUser();

      const emptyRes = await request(app)
        .patch('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({});
      expect(emptyRes.status).toBe(400);

      const shortNameRes = await request(app)
        .patch('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'A' });
      expect(shortNameRes.status).toBe(400);

      const badPhoneRes = await request(app)
        .patch('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ phone: 'invalid-phone!' });
      expect(badPhoneRes.status).toBe(400);
    });

    it('rejects attempts to modify restricted fields such as email, role, passwordHash, or isActive', async () => {
      const { user, accessToken } = await seedUser('citizen');

      for (const payload of [
        { email: 'hacked@example.com' },
        { role: 'admin' },
        { passwordHash: 'fakehash' },
        { isActive: false },
        { name: 'Valid Name', role: 'admin' },
      ]) {
        const res = await request(app)
          .patch('/api/v1/auth/me')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(payload);
        expect(res.status).toBe(400);
      }

      const freshUser = await User.findById(user._id);
      expect(freshUser?.email).toBe('user@example.com');
      expect(freshUser?.role).toBe('citizen');
      expect(freshUser?.isActive).toBe(true);
    });
  });

  describe('PATCH /api/v1/auth/password', () => {
    it('changes password, revokes other RefreshSessions, rotates current cookie, and enforces new password on login', async () => {
      const { user, password } = await seedUser('citizen', 'sec@example.com');

      // Login on Device A (other session) and Device B (current session)
      const loginDeviceA = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'sec@example.com', password });
      expect(loginDeviceA.status).toBe(200);
      const cookieDeviceA = loginDeviceA.headers['set-cookie'][0];

      const loginDeviceB = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'sec@example.com', password });
      expect(loginDeviceB.status).toBe(200);
      const accessTokenB = loginDeviceB.body.data.accessToken as string;
      const cookieDeviceB = loginDeviceB.headers['set-cookie'][0];

      const sessionsBefore = await RefreshSession.find({
        userId: user._id,
        revokedAt: null,
      });
      expect(sessionsBefore).toHaveLength(2);

      // Change password from Device B
      const newPassword = 'BrandNewPassword456!';
      const changeRes = await request(app)
        .patch('/api/v1/auth/password')
        .set('Authorization', `Bearer ${accessTokenB}`)
        .set('Cookie', [cookieDeviceB.split(';')[0]])
        .send({
          currentPassword: password,
          newPassword,
          confirmPassword: newPassword,
        });

      expect(changeRes.status).toBe(200);
      expect(changeRes.body.status).toBe('ok');
      expect(changeRes.body.data.accessToken).toBeTruthy();

      // Verify rotated HttpOnly refresh cookie was set
      const rotatedCookies = changeRes.headers['set-cookie'];
      expect(rotatedCookies).toBeDefined();
      const rotatedCookieHeader = rotatedCookies[0];
      expect(rotatedCookieHeader).toContain(`${REFRESH_COOKIE_NAME}=`);
      expect(rotatedCookieHeader).toContain('HttpOnly');
      expect(rotatedCookieHeader).toContain('Path=/api/v1/auth');

      // Verify password hash in DB uses new password and has 12 rounds ($2a$12$ or $2b$12$)
      const updatedUser = await User.findById(user._id).select('+passwordHash');
      expect(updatedUser?.passwordHash).toMatch(/^\$2[ab]\$12\$/);
      expect(
        await verifyPassword(newPassword, updatedUser!.passwordHash),
      ).toBe(true);

      // Device B's rotated refresh cookie must work
      const refreshB = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [rotatedCookieHeader.split(';')[0]]);
      expect(refreshB.status).toBe(200);
      expect(refreshB.body.data.accessToken).toBeTruthy();

      // Device A's refresh session must be revoked
      const refreshA = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [cookieDeviceA.split(';')[0]]);
      expect(refreshA.status).toBe(401);

      // Old password cannot be used to log in
      const oldLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'sec@example.com', password });
      expect(oldLoginRes.status).toBe(401);

      // New password succeeds on login
      const newLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'sec@example.com', password: newPassword });
      expect(newLoginRes.status).toBe(200);
    });

    it('rejects incorrect current password, weak password, mismatch, and password reuse', async () => {
      const { accessToken, password } = await seedUser();

      const wrongCurrent = await request(app)
        .patch('/api/v1/auth/password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          currentPassword: 'WrongPassword!',
          newPassword: 'NewValidPassword1!',
          confirmPassword: 'NewValidPassword1!',
        });
      expect(wrongCurrent.status).toBe(400);

      const weakNew = await request(app)
        .patch('/api/v1/auth/password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          currentPassword: password,
          newPassword: 'short',
          confirmPassword: 'short',
        });
      expect(weakNew.status).toBe(400);

      const mismatch = await request(app)
        .patch('/api/v1/auth/password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          currentPassword: password,
          newPassword: 'NewValidPassword1!',
          confirmPassword: 'DifferentPassword1!',
        });
      expect(mismatch.status).toBe(400);

      const reuseCurrent = await request(app)
        .patch('/api/v1/auth/password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          currentPassword: password,
          newPassword: password,
          confirmPassword: password,
        });
      expect(reuseCurrent.status).toBe(400);
    });
  });
});
