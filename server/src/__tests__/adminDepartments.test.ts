import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { AuditLog, Department, Issue, User } from '../models/index.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Admin Department Management APIs', () => {
  let mongoServer: MongoMemoryServer;
  const app = createApp();

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([
      User.syncIndexes(),
      Department.syncIndexes(),
      Issue.syncIndexes(),
      AuditLog.syncIndexes(),
    ]);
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

  async function seedAdmin() {
    const passwordHash = await hashPassword('AdminDeptPass123!');
    const admin = await User.create({
      name: 'Meera Admin',
      email: 'admin-dept-mgmt@example.com',
      passwordHash,
      role: 'admin',
    });
    return {
      admin,
      token: signAccessToken(String(admin._id), admin.role),
    };
  }

  it('rejects unauthenticated requests with 401 and citizen/staff requests with 403', async () => {
    const passwordHash = await hashPassword('RoleDeptPass123!');
    const [citizen, staff] = await Promise.all([
      User.create({
        name: 'Citizen User',
        email: 'cit-dept-mgmt@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Staff User',
        email: 'staff-dept-mgmt@example.com',
        passwordHash,
        role: 'department_staff',
      }),
    ]);

    const citizenToken = signAccessToken(String(citizen._id), citizen.role);
    const staffToken = signAccessToken(String(staff._id), staff.role);
    const fakeId = new mongoose.Types.ObjectId().toString();

    expect(
      (await request(app).post('/api/v1/admin/departments').send({})).status,
    ).toBe(401);
    expect(
      (await request(app).patch(`/api/v1/admin/departments/${fakeId}`).send({}))
        .status,
    ).toBe(401);

    expect(
      (
        await request(app)
          .post('/api/v1/admin/departments')
          .set('Authorization', `Bearer ${citizenToken}`)
          .send({
            name: 'Roads',
            code: 'ROADS',
            description: 'Roads department',
          })
      ).status,
    ).toBe(403);

    expect(
      (
        await request(app)
          .patch(`/api/v1/admin/departments/${fakeId}`)
          .set('Authorization', `Bearer ${staffToken}`)
          .send({ name: 'Updated' })
      ).status,
    ).toBe(403);
  });

  it('allows Admin to create a department (201), writes AuditLog, and includes contact fields in GET', async () => {
    const { token } = await seedAdmin();

    const createRes = await request(app)
      .post('/api/v1/admin/departments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Public Works',
        code: 'pw_dept',
        description: 'Handles city roads, bridges, and public buildings.',
        contactEmail: 'PW@Civiic.Local',
        contactPhone: '+91-80-12345678',
        slaHours: 48,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe('ok');
    expect(createRes.body.data.department).toMatchObject({
      name: 'Public Works',
      code: 'PW_DEPT',
      description: 'Handles city roads, bridges, and public buildings.',
      contactEmail: 'pw@civiic.local',
      contactPhone: '+91-80-12345678',
      slaHours: 48,
      isActive: true,
    });

    const auditLogs = await AuditLog.find({
      action: 'department.created',
      targetType: 'Department',
    });
    expect(auditLogs).toHaveLength(1);

    const listRes = await request(app)
      .get('/api/v1/admin/departments')
      .set('Authorization', `Bearer ${token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.departments[0]).toMatchObject({
      name: 'Public Works',
      code: 'PW_DEPT',
      contactEmail: 'pw@civiic.local',
      contactPhone: '+91-80-12345678',
    });
  });

  it('rejects duplicate department names (including case variants) and duplicate codes with 409', async () => {
    const { token } = await seedAdmin();

    await Department.create({
      name: 'Water Supply',
      code: 'WATER',
      description: 'Maintains water lines',
    });

    const dupName = await request(app)
      .post('/api/v1/admin/departments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'water supply',
        code: 'WATER2',
        description: 'Duplicate name case variant',
      });
    expect(dupName.status).toBe(409);

    const dupCode = await request(app)
      .post('/api/v1/admin/departments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Water Management',
        code: 'water',
        description: 'Duplicate code',
      });
    expect(dupCode.status).toBe(409);
  });

  it('allows Admin to update department details and validates ObjectId, 404, empty body, and duplicates', async () => {
    const { token } = await seedAdmin();

    const [dept1, dept2] = await Promise.all([
      Department.create({
        name: 'Sanitation',
        code: 'SAN',
        description: 'Waste management',
      }),
      Department.create({
        name: 'Parks & Gardens',
        code: 'PARKS',
        description: 'Public parks',
      }),
    ]);

    // Invalid ObjectId
    const invalidIdRes = await request(app)
      .patch('/api/v1/admin/departments/not-an-id')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'New Name' });
    expect(invalidIdRes.status).toBe(400);

    // Missing department
    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app)
      .patch(`/api/v1/admin/departments/${missingId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'New Name' });
    expect(notFoundRes.status).toBe(404);

    // Empty update body
    const emptyBodyRes = await request(app)
      .patch(`/api/v1/admin/departments/${dept1._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(emptyBodyRes.status).toBe(400);

    // Unknown field rejected
    const unknownFieldRes = await request(app)
      .patch(`/api/v1/admin/departments/${dept1._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ unexpectedField: 'value' });
    expect(unknownFieldRes.status).toBe(400);

    // Duplicate name against another department
    const dupUpdateRes = await request(app)
      .patch(`/api/v1/admin/departments/${dept1._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'parks & gardens' });
    expect(dupUpdateRes.status).toBe(409);

    // Duplicate code against another department
    const dupCodeUpdateRes = await request(app)
      .patch(`/api/v1/admin/departments/${dept1._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ code: dept2.code });
    expect(dupCodeUpdateRes.status).toBe(409);

    // Valid update
    const updateRes = await request(app)
      .patch(`/api/v1/admin/departments/${dept1._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        description: 'City-wide solid waste and street cleaning',
        slaHours: 24,
        contactEmail: 'sanitation@civiic.local',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.department).toMatchObject({
      id: String(dept1._id),
      name: 'Sanitation',
      description: 'City-wide solid waste and street cleaning',
      slaHours: 24,
      contactEmail: 'sanitation@civiic.local',
    });

    const auditLogs = await AuditLog.find({
      action: 'department.updated',
      targetId: dept1._id,
    });
    expect(auditLogs).toHaveLength(1);
  });

  it('blocks deactivation when active staff are assigned, allows when none are active, and preserves historical issue references', async () => {
    const { token } = await seedAdmin();
    const passwordHash = await hashPassword('StaffPass123!');

    const dept = await Department.create({
      name: 'Street Lighting',
      code: 'LIGHTS',
      description: 'Streetlight repairs',
    });

    const [citizen, staff] = await Promise.all([
      User.create({
        name: 'Citizen Reporter',
        email: 'rep@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Lighting Staff',
        email: 'light-staff@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: dept._id,
        isActive: true,
      }),
    ]);

    const historicalIssue = await Issue.create({
      title: 'Broken pole lamp',
      description: 'Lamp pole damaged on 5th Avenue.',
      category: 'electricity',
      location: { address: '5th Avenue', latitude: 12.97, longitude: 77.59 },
      creatorId: citizen._id,
      departmentId: dept._id,
    });

    // Blocked while active staff is assigned
    const blockedRes = await request(app)
      .patch(`/api/v1/admin/departments/${dept._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isActive: false });
    expect(blockedRes.status).toBe(409);
    expect(blockedRes.body.message).toContain('active staff members');

    // Mark staff inactive -> deactivation succeeds
    await User.updateOne({ _id: staff._id }, { $set: { isActive: false } });

    const deactivatedRes = await request(app)
      .patch(`/api/v1/admin/departments/${dept._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isActive: false });
    expect(deactivatedRes.status).toBe(200);
    expect(deactivatedRes.body.data.department.isActive).toBe(false);

    // Historical issue reference remains intact
    const persistedIssue = await Issue.findById(historicalIssue._id);
    expect(String(persistedIssue?.departmentId)).toBe(String(dept._id));
  });
});
