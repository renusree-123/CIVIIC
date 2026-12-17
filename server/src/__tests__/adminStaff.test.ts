import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { AuditLog, Department, Issue, RefreshSession, User } from '../models/index.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Admin Staff Management APIs', () => {
  const app = createApp();
  let mongoServer: MongoMemoryServer;
  let adminId: string;
  let adminToken: string;
  let citizenId: string;
  let citizenToken: string;
  let staffToken: string;
  let activeDeptId: string;
  let secondActiveDeptId: string;
  let inactiveDeptId: string;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([
      User.syncIndexes(),
      Department.syncIndexes(),
      Issue.syncIndexes(),
      AuditLog.syncIndexes(),
      RefreshSession.syncIndexes(),
    ]);
  });

  afterAll(async () => {
    await disconnectDatabase();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Department.deleteMany({}),
      Issue.deleteMany({}),
      AuditLog.deleteMany({}),
      RefreshSession.deleteMany({}),
    ]);

    const passwordHash = await hashPassword('Password123!');

    const [activeDept, secondDept, inactiveDept] = await Department.create([
      {
        name: 'Roads and Highways',
        code: 'ROADS',
        description: 'Road maintenance and street lighting',
        slaHours: 48,
        isActive: true,
      },
      {
        name: 'Water Supply',
        code: 'WATER',
        description: 'Municipal water pipelines and drainage',
        slaHours: 24,
        isActive: true,
      },
      {
        name: 'Legacy Department',
        code: 'LEGACY',
        description: 'Deactivated department',
        slaHours: 72,
        isActive: false,
      },
    ]);

    activeDeptId = activeDept._id.toString();
    secondActiveDeptId = secondDept._id.toString();
    inactiveDeptId = inactiveDept._id.toString();

    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@civiic.gov',
      passwordHash,
      role: 'admin',
      isActive: true,
    });
    adminId = admin._id.toString();
    adminToken = signAccessToken(adminId, 'admin');

    const citizen = await User.create({
      name: 'Citizen User',
      email: 'citizen@example.com',
      passwordHash,
      role: 'citizen',
      isActive: true,
    });
    citizenId = citizen._id.toString();
    citizenToken = signAccessToken(citizenId, 'citizen');

    const staff = await User.create({
      name: 'Existing Staff',
      email: 'existing.staff@civiic.gov',
      passwordHash,
      role: 'department_staff',
      departmentId: activeDept._id,
      phone: '555-0100',
      isActive: true,
    });
    staffToken = signAccessToken(staff._id.toString(), 'department_staff');
  });

  describe('GET /api/v1/admin/staff', () => {
    it('returns staff with phone and timestamps and never exposes passwordHash', async () => {
      const response = await request(app)
        .get('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body.data.staff).toHaveLength(1);
      expect(response.body.data.staff[0]).toMatchObject({
        name: 'Existing Staff',
        email: 'existing.staff@civiic.gov',
        role: 'department_staff',
        departmentId: activeDeptId,
        phone: '555-0100',
        isActive: true,
      });
      expect(response.body.data.staff[0].createdAt).toBeDefined();
      expect(response.body.data.staff[0].updatedAt).toBeDefined();
      expect(JSON.stringify(response.body)).not.toContain('passwordHash');
    });
  });

  describe('POST /api/v1/admin/staff', () => {
    it('creates a department_staff user, hashes password with 12 rounds, logs audit, and excludes secrets', async () => {
      const response = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: '  Priya Sharma  ',
          email: '  Priya.Sharma@Civiic.Gov  ',
          password: 'StaffPassword123!',
          departmentId: activeDeptId,
          phone: ' +91-9876543210 ',
        });

      expect(response.status).toBe(201);
      expect(response.body.status).toBe('ok');
      expect(response.body.data.staff).toMatchObject({
        name: 'Priya Sharma',
        email: 'priya.sharma@civiic.gov',
        role: 'department_staff',
        departmentId: activeDeptId,
        phone: '+91-9876543210',
        isActive: true,
      });
      expect(response.body.data.staff.id).toBeDefined();
      expect(response.body.data.staff.createdAt).toBeDefined();
      expect(response.body.data.staff.updatedAt).toBeDefined();

      const serialized = JSON.stringify(response.body);
      expect(serialized).not.toContain('passwordHash');
      expect(serialized).not.toContain('StaffPassword123!');
      expect(serialized).not.toContain('accessToken');
      expect(serialized).not.toContain('refreshToken');

      const createdUser = await User.findById(response.body.data.staff.id).select('+passwordHash');
      expect(createdUser).not.toBeNull();
      expect(createdUser!.role).toBe('department_staff');
      expect(createdUser!.isActive).toBe(true);
      expect(createdUser!.passwordHash).not.toBe('StaffPassword123!');
      expect(bcrypt.getRounds(createdUser!.passwordHash)).toBe(12);
      expect(await bcrypt.compare('StaffPassword123!', createdUser!.passwordHash)).toBe(true);

      const auditLog = await AuditLog.findOne({
        action: 'staff.created',
        targetId: createdUser!._id,
      });
      expect(auditLog).not.toBeNull();
      expect(auditLog!.targetType).toBe('User');
      expect(auditLog!.actorId.toString()).toBe(adminId);
    });

    it('rejects duplicate email with 409', async () => {
      const response = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Duplicate Staff',
          email: 'EXISTING.STAFF@civiic.gov',
          password: 'StaffPassword123!',
          departmentId: activeDeptId,
        });

      expect(response.status).toBe(409);
      expect(response.body.status).toBe('error');
    });

    it('rejects missing department with 404 and inactive department with 400', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();
      const missingRes = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'New Staff',
          email: 'new1@civiic.gov',
          password: 'StaffPassword123!',
          departmentId: missingId,
        });

      expect(missingRes.status).toBe(404);

      const inactiveRes = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'New Staff',
          email: 'new2@civiic.gov',
          password: 'StaffPassword123!',
          departmentId: inactiveDeptId,
        });

      expect(inactiveRes.status).toBe(400);
    });

    it('rejects invalid payloads including role escalation attempts with 400', async () => {
      const shortPasswordRes = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'A',
          email: 'not-an-email',
          password: 'short',
          departmentId: 'invalid-id',
        });

      expect(shortPasswordRes.status).toBe(400);

      const roleFieldRes = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Role Escalation',
          email: 'escalate@civiic.gov',
          password: 'StaffPassword123!',
          departmentId: activeDeptId,
          role: 'admin',
        });

      expect(roleFieldRes.status).toBe(400);
    });
  });

  describe('PATCH /api/v1/admin/staff/:id', () => {
    it('updates staff details, clears phone with null, reassigns active department, and records audit log', async () => {
      const staff = await User.findOne({ email: 'existing.staff@civiic.gov' });
      expect(staff).not.toBeNull();

      const response = await request(app)
        .patch(`/api/v1/admin/staff/${staff!._id.toString()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Staff Name',
          email: 'updated.staff@civiic.gov',
          departmentId: secondActiveDeptId,
          phone: null,
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body.data.staff).toMatchObject({
        id: staff!._id.toString(),
        name: 'Updated Staff Name',
        email: 'updated.staff@civiic.gov',
        role: 'department_staff',
        departmentId: secondActiveDeptId,
        phone: null,
        isActive: true,
      });

      const updatedInDb = await User.findById(staff!._id);
      expect(updatedInDb!.phone).toBeUndefined();
      expect(updatedInDb!.departmentId?.toString()).toBe(secondActiveDeptId);

      const auditLog = await AuditLog.findOne({
        action: 'staff.updated',
        targetId: staff!._id,
      });
      expect(auditLog).not.toBeNull();
    });

    it('rejects reassigning to missing or inactive department', async () => {
      const staff = await User.findOne({ email: 'existing.staff@civiic.gov' });

      const missingDeptRes = await request(app)
        .patch(`/api/v1/admin/staff/${staff!._id.toString()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ departmentId: new mongoose.Types.ObjectId().toString() });

      expect(missingDeptRes.status).toBe(404);

      const inactiveDeptRes = await request(app)
        .patch(`/api/v1/admin/staff/${staff!._id.toString()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ departmentId: inactiveDeptId });

      expect(inactiveDeptRes.status).toBe(400);
    });

    it('rejects duplicate email with 409', async () => {
      const staff = await User.findOne({ email: 'existing.staff@civiic.gov' });

      const response = await request(app)
        .patch(`/api/v1/admin/staff/${staff!._id.toString()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ email: 'citizen@example.com' });

      expect(response.status).toBe(409);
    });

    it('rejects empty update, unknown fields, invalid ObjectId, and missing user', async () => {
      const staff = await User.findOne({ email: 'existing.staff@civiic.gov' });

      const emptyRes = await request(app)
        .patch(`/api/v1/admin/staff/${staff!._id.toString()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});
      expect(emptyRes.status).toBe(400);

      const roleChangeRes = await request(app)
        .patch(`/api/v1/admin/staff/${staff!._id.toString()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'admin' });
      expect(roleChangeRes.status).toBe(400);

      const invalidIdRes = await request(app)
        .patch('/api/v1/admin/staff/not-a-valid-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Test' });
      expect(invalidIdRes.status).toBe(400);

      const missingUserRes = await request(app)
        .patch(`/api/v1/admin/staff/${new mongoose.Types.ObjectId().toString()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Test' });
      expect(missingUserRes.status).toBe(404);
    });

    it('rejects modifying citizen accounts and rejects self-modification', async () => {
      const citizenRes = await request(app)
        .patch(`/api/v1/admin/staff/${citizenId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Cannot Edit Citizen' });
      expect(citizenRes.status).toBe(404);

      const anotherAdmin = await User.create({
        name: 'Other Admin',
        email: 'other.admin@civiic.gov',
        passwordHash: await hashPassword('Password123!'),
        role: 'admin',
        isActive: true,
      });

      const otherAdminRes = await request(app)
        .patch(`/api/v1/admin/staff/${anotherAdmin._id.toString()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Cannot Edit Admin' });
      expect(otherAdminRes.status).toBe(404);

      const selfRes = await request(app)
        .patch(`/api/v1/admin/staff/${adminId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: false });
      expect(selfRes.status).toBe(403);
    });
  });

  describe('Staff deactivation security', () => {
    it('revokes active refresh sessions, blocks login and refresh, and preserves issue assignments', async () => {
      const staff = await User.findOne({ email: 'existing.staff@civiic.gov' });
      expect(staff).not.toBeNull();

      // Log in as staff to create an active RefreshSession
      const loginBeforeRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'existing.staff@civiic.gov', password: 'Password123!' });
      expect(loginBeforeRes.status).toBe(200);
      const cookies = loginBeforeRes.headers['set-cookie'];
      expect(cookies).toBeDefined();

      // Assign an issue to this staff member
      const issue = await Issue.create({
        title: 'Broken Streetlight',
        description: 'Streetlight near Sector 5 park is out.',
        category: 'electricity',
        priority: 'medium',
        status: 'in_progress',
        location: {
          latitude: 28.6139,
          longitude: 77.209,
          address: 'Sector 5 Park',
        },
        creatorId: new mongoose.Types.ObjectId(citizenId),
        departmentId: new mongoose.Types.ObjectId(activeDeptId),
        assigneeId: staff!._id,
      });

      // Deactivate staff member
      const deactivateRes = await request(app)
        .patch(`/api/v1/admin/staff/${staff!._id.toString()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: false });

      expect(deactivateRes.status).toBe(200);
      expect(deactivateRes.body.data.staff.isActive).toBe(false);

      // Verify RefreshSession documents are revoked
      const activeSessions = await RefreshSession.countDocuments({
        userId: staff!._id,
        revokedAt: null,
      });
      expect(activeSessions).toBe(0);

      const revokedSessions = await RefreshSession.countDocuments({
        userId: staff!._id,
        revokedAt: { $ne: null },
      });
      expect(revokedSessions).toBeGreaterThanOrEqual(1);

      // Verify deactivated staff cannot log in
      const loginAfterRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'existing.staff@civiic.gov', password: 'Password123!' });
      expect(loginAfterRes.status).toBe(401);

      // Verify deactivated staff cannot refresh their session
      const refreshAfterRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookies);
      expect(refreshAfterRes.status).toBe(401);

      // Verify historical issue assignment and staff account are preserved
      const preservedStaff = await User.findById(staff!._id);
      expect(preservedStaff).not.toBeNull();
      const preservedIssue = await Issue.findById(issue._id);
      expect(preservedIssue!.assigneeId?.toString()).toBe(staff!._id.toString());
    });
  });

  describe('Authorization checks', () => {
    it('returns 401 when unauthenticated and 403 for citizen or department_staff', async () => {
      const unauthGet = await request(app).get('/api/v1/admin/staff');
      expect(unauthGet.status).toBe(401);

      const unauthPost = await request(app).post('/api/v1/admin/staff').send({});
      expect(unauthPost.status).toBe(401);

      const unauthPatch = await request(app)
        .patch(`/api/v1/admin/staff/${new mongoose.Types.ObjectId().toString()}`)
        .send({ name: 'Test' });
      expect(unauthPatch.status).toBe(401);

      const citizenPost = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          name: 'Blocked',
          email: 'blocked@civiic.gov',
          password: 'Password123!',
          departmentId: activeDeptId,
        });
      expect(citizenPost.status).toBe(403);

      const staffPost = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          name: 'Blocked',
          email: 'blocked2@civiic.gov',
          password: 'Password123!',
          departmentId: activeDeptId,
        });
      expect(staffPost.status).toBe(403);

      const citizenPatch = await request(app)
        .patch(`/api/v1/admin/staff/${new mongoose.Types.ObjectId().toString()}`)
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({ name: 'Blocked' });
      expect(citizenPatch.status).toBe(403);

      const staffPatch = await request(app)
        .patch(`/api/v1/admin/staff/${new mongoose.Types.ObjectId().toString()}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ name: 'Blocked' });
      expect(staffPatch.status).toBe(403);
    });
  });
});
