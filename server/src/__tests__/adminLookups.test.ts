import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Department, User } from '../models/index.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Admin Department & Staff Lookup APIs', () => {
  let mongoServer: MongoMemoryServer;
  const app = createApp();

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([User.syncIndexes(), Department.syncIndexes()]);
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
    const passwordHash = await hashPassword('AdminLookupPass123!');
    const admin = await User.create({
      name: 'Meera Admin',
      email: 'admin-lookup@example.com',
      passwordHash,
      role: 'admin',
    });
    return {
      admin,
      token: signAccessToken(String(admin._id), admin.role),
    };
  }

  it('rejects unauthenticated requests with 401 and non-admin requests with 403', async () => {
    const passwordHash = await hashPassword('RoleLookupPass123!');
    const [citizen, staff] = await Promise.all([
      User.create({
        name: 'Citizen User',
        email: 'cit-lookup@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Staff User',
        email: 'staff-lookup@example.com',
        passwordHash,
        role: 'department_staff',
      }),
    ]);

    const citizenToken = signAccessToken(String(citizen._id), citizen.role);
    const staffToken = signAccessToken(String(staff._id), staff.role);

    for (const endpoint of ['/api/v1/admin/departments', '/api/v1/admin/staff']) {
      expect((await request(app).get(endpoint)).status).toBe(401);
      expect(
        (
          await request(app)
            .get(endpoint)
            .set('Authorization', `Bearer ${citizenToken}`)
        ).status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .get(endpoint)
            .set('Authorization', `Bearer ${staffToken}`)
        ).status,
      ).toBe(403);
    }
  });

  it('returns empty arrays when no departments or staff exist', async () => {
    const { token } = await seedAdmin();

    const [deptRes, staffRes] = await Promise.all([
      request(app)
        .get('/api/v1/admin/departments')
        .set('Authorization', `Bearer ${token}`),
      request(app)
        .get('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${token}`),
    ]);

    expect(deptRes.status).toBe(200);
    expect(deptRes.body).toEqual({
      status: 'ok',
      data: { departments: [] },
    });

    expect(staffRes.status).toBe(200);
    expect(staffRes.body).toEqual({
      status: 'ok',
      data: { staff: [] },
    });
  });

  it('retrieves departments sorted by name and respects activeOnly', async () => {
    const { token } = await seedAdmin();

    await Department.create([
      {
        name: 'Water Supply',
        code: 'WATER',
        description: 'Water pipelines and supply',
        slaHours: 48,
        isActive: true,
      },
      {
        name: 'Roads & Infrastructure',
        code: 'ROADS',
        description: 'Road maintenance',
        slaHours: 72,
        isActive: true,
      },
      {
        name: 'Archived Unit',
        code: 'ARCH',
        description: 'Retired unit',
        slaHours: 96,
        isActive: false,
      },
    ]);

    const activeRes = await request(app)
      .get('/api/v1/admin/departments')
      .set('Authorization', `Bearer ${token}`);

    expect(activeRes.status).toBe(200);
    expect(activeRes.body.data.departments).toHaveLength(2);
    expect(
      activeRes.body.data.departments.map((d: { name: string }) => d.name),
    ).toEqual(['Roads & Infrastructure', 'Water Supply']);
    expect(activeRes.body.data.departments[0]).toMatchObject({
      name: 'Roads & Infrastructure',
      code: 'ROADS',
      description: 'Road maintenance',
      slaHours: 72,
      isActive: true,
    });

    const allRes = await request(app)
      .get('/api/v1/admin/departments?activeOnly=false')
      .set('Authorization', `Bearer ${token}`);

    expect(allRes.status).toBe(200);
    expect(allRes.body.data.departments).toHaveLength(3);
    expect(
      allRes.body.data.departments.map((d: { name: string }) => d.name),
    ).toEqual(['Archived Unit', 'Roads & Infrastructure', 'Water Supply']);
  });

  it('retrieves department_staff sorted by name, filters by departmentId and activeOnly, and omits passwordHash', async () => {
    const { token } = await seedAdmin();
    const passwordHash = await hashPassword('StaffLookupPass123!');

    const [roadsDept, waterDept] = await Promise.all([
      Department.create({
        name: 'Roads & Infrastructure',
        code: 'ROADS',
        description: 'Road maintenance',
      }),
      Department.create({
        name: 'Water Supply',
        code: 'WATER',
        description: 'Water lines',
      }),
    ]);

    await User.create([
      {
        name: 'Zara Staff',
        email: 'zara-staff@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: roadsDept._id,
        isActive: true,
      },
      {
        name: 'Amit Staff',
        email: 'amit-staff@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: waterDept._id,
        isActive: true,
      },
      {
        name: 'Inactive Staff',
        email: 'inactive-staff@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: roadsDept._id,
        isActive: false,
      },
      {
        name: 'Citizen User',
        email: 'citizen-excluded@example.com',
        passwordHash,
        role: 'citizen',
      },
    ]);

    // Default activeOnly=true
    const activeRes = await request(app)
      .get('/api/v1/admin/staff')
      .set('Authorization', `Bearer ${token}`);

    expect(activeRes.status).toBe(200);
    expect(activeRes.body.data.staff).toHaveLength(2);
    expect(
      activeRes.body.data.staff.map((s: { name: string }) => s.name),
    ).toEqual(['Amit Staff', 'Zara Staff']);

    // Filter by departmentId + activeOnly=false
    const roadsAllRes = await request(app)
      .get(`/api/v1/admin/staff?departmentId=${roadsDept._id}&activeOnly=false`)
      .set('Authorization', `Bearer ${token}`);

    expect(roadsAllRes.status).toBe(200);
    expect(roadsAllRes.body.data.staff).toHaveLength(2);
    expect(
      roadsAllRes.body.data.staff.map((s: { name: string }) => s.name),
    ).toEqual(['Inactive Staff', 'Zara Staff']);

    const serialized = JSON.stringify(roadsAllRes.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('citizen-excluded@example.com');

    // Invalid departmentId returns 400
    const invalidRes = await request(app)
      .get('/api/v1/admin/staff?departmentId=not-an-objectid')
      .set('Authorization', `Bearer ${token}`);
    expect(invalidRes.status).toBe(400);
  });
});
