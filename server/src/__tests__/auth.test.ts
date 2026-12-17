import express from 'express';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { User } from '../models/index.js';
import {
  clearRevokedTokens,
  hashPassword,
  signAccessToken,
} from '../utils/auth.js';

describe('Authentication and Role-Based Authorization', () => {
  let mongoServer: MongoMemoryServer;
  const app = createApp();

  // Dedicated test app to verify authorize(...) middleware on protected routes
  const rbacTestApp = express();
  rbacTestApp.use(express.json());
  rbacTestApp.get(
    '/citizen-only',
    authenticate,
    authorize('citizen'),
    (req, res) => res.json({ status: 'ok', role: req.user?.role }),
  );
  rbacTestApp.get(
    '/staff-or-admin',
    authenticate,
    authorize('department_staff', 'admin'),
    (req, res) => res.json({ status: 'ok', role: req.user?.role }),
  );
  rbacTestApp.get(
    '/admin-only',
    authenticate,
    authorize('admin'),
    (req, res) => res.json({ status: 'ok', role: req.user?.role }),
  );
  rbacTestApp.use(errorHandler);

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await User.syncIndexes();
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

  it('registers a citizen account, hashes password with 12 rounds, and omits sensitive fields', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({
      name: 'Asha Citizen',
      email: 'Asha@Example.com',
      password: 'StrongPassword123!',
      role: 'admin', // Attempted privilege escalation must be ignored
    });

    expect(response.status).toBe(201);
    expect(response.body.status).toBe('ok');
    expect(response.body.data.user).toMatchObject({
      name: 'Asha Citizen',
      email: 'asha@example.com',
      role: 'citizen',
      isActive: true,
    });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.body.data.user.password).toBeUndefined();
    expect(response.body.data.user.__v).toBeUndefined();
    expect(typeof response.body.data.accessToken).toBe('string');

    // Verify password is hashed with 12 salt rounds in MongoDB
    const savedUser = await User.findOne({ email: 'asha@example.com' }).select(
      '+passwordHash',
    );
    expect(savedUser).not.toBeNull();
    expect(savedUser?.passwordHash).not.toBe('StrongPassword123!');
    expect(savedUser?.passwordHash).toMatch(/^\$2[aby]\$12\$/);
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'First User',
      email: 'dup@example.com',
      password: 'StrongPassword123!',
    });

    const duplicate = await request(app).post('/api/v1/auth/register').send({
      name: 'Second User',
      email: 'dup@example.com',
      password: 'AnotherPassword123!',
    });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toMatchObject({
      status: 'error',
      message: 'Email is already registered',
    });
  });

  it('logs in with valid credentials, issues 15m JWT, and rejects wrong password', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'CorrectPassword123!',
    });

    const loginSuccess = await request(app).post('/api/v1/auth/login').send({
      email: 'login@example.com',
      password: 'CorrectPassword123!',
    });

    expect(loginSuccess.status).toBe(200);
    expect(loginSuccess.body.data.user.email).toBe('login@example.com');
    expect(loginSuccess.body.data.user.passwordHash).toBeUndefined();

    const decoded = jwt.decode(
      loginSuccess.body.data.accessToken,
    ) as jwt.JwtPayload;
    expect(decoded.exp && decoded.iat ? decoded.exp - decoded.iat : 0).toBe(
      15 * 60,
    );

    const wrongPassword = await request(app).post('/api/v1/auth/login').send({
      email: 'login@example.com',
      password: 'WrongPassword123!',
    });

    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body).toMatchObject({
      status: 'error',
      message: 'Invalid email or password',
    });
  });

  it('returns profile on GET /api/v1/auth/me and rejects missing/invalid JWT', async () => {
    const registerRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Profile User',
      email: 'profile@example.com',
      password: 'StrongPassword123!',
    });
    const token = registerRes.body.data.accessToken as string;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user).toMatchObject({
      name: 'Profile User',
      email: 'profile@example.com',
      role: 'citizen',
    });
    expect(meRes.body.data.user.passwordHash).toBeUndefined();

    const missingAuth = await request(app).get('/api/v1/auth/me');
    expect(missingAuth.status).toBe(401);

    const invalidAuth = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidAuth.status).toBe(401);
  });

  it('invalidates the access token on POST /api/v1/auth/logout', async () => {
    const registerRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Logout User',
      email: 'logout@example.com',
      password: 'StrongPassword123!',
    });
    const token = registerRes.body.data.accessToken as string;

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body).toMatchObject({
      status: 'ok',
      message: 'Logged out successfully',
    });

    const afterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(afterLogout.status).toBe(401);
  });

  it('enforces citizen, department_staff, and admin role authorization', async () => {
    const passwordHash = await hashPassword('RolePassword123!');

    const [citizen, staff, admin] = await Promise.all([
      User.create({
        name: 'Citizen User',
        email: 'citizen-rbac@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Staff User',
        email: 'staff-rbac@example.com',
        passwordHash,
        role: 'department_staff',
      }),
      User.create({
        name: 'Admin User',
        email: 'admin-rbac@example.com',
        passwordHash,
        role: 'admin',
      }),
    ]);

    const citizenToken = signAccessToken(String(citizen._id), citizen.role);
    const staffToken = signAccessToken(String(staff._id), staff.role);
    const adminToken = signAccessToken(String(admin._id), admin.role);

    // Citizen route
    expect(
      (
        await request(rbacTestApp)
          .get('/citizen-only')
          .set('Authorization', `Bearer ${citizenToken}`)
      ).status,
    ).toBe(200);
    expect(
      (
        await request(rbacTestApp)
          .get('/citizen-only')
          .set('Authorization', `Bearer ${staffToken}`)
      ).status,
    ).toBe(403);

    // Department Staff or Admin route
    expect(
      (
        await request(rbacTestApp)
          .get('/staff-or-admin')
          .set('Authorization', `Bearer ${citizenToken}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(rbacTestApp)
          .get('/staff-or-admin')
          .set('Authorization', `Bearer ${staffToken}`)
      ).status,
    ).toBe(200);
    expect(
      (
        await request(rbacTestApp)
          .get('/staff-or-admin')
          .set('Authorization', `Bearer ${adminToken}`)
      ).status,
    ).toBe(200);

    // Admin-only route
    expect(
      (
        await request(rbacTestApp)
          .get('/admin-only')
          .set('Authorization', `Bearer ${citizenToken}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(rbacTestApp)
          .get('/admin-only')
          .set('Authorization', `Bearer ${staffToken}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(rbacTestApp)
          .get('/admin-only')
          .set('Authorization', `Bearer ${adminToken}`)
      ).status,
    ).toBe(200);
  });
});
