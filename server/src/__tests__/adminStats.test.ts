import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Department, Issue, User } from '../models/index.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('GET /api/v1/admin/stats', () => {
  let mongoServer: MongoMemoryServer;
  const app = createApp();

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([
      User.syncIndexes(),
      Department.syncIndexes(),
      Issue.syncIndexes(),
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

  async function createAdminUser() {
    const passwordHash = await hashPassword('AdminStatsPass123!');
    const admin = await User.create({
      name: 'Meera Admin',
      email: 'admin-stats@example.com',
      passwordHash,
      role: 'admin',
    });
    return {
      admin,
      token: signAccessToken(String(admin._id), admin.role),
    };
  }

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/admin/stats');
    expect(res.status).toBe(401);
  });

  it('rejects citizen and department_staff requests with 403', async () => {
    const passwordHash = await hashPassword('RoleStatsPass123!');
    const [citizen, staff] = await Promise.all([
      User.create({
        name: 'Citizen User',
        email: 'cit-stats@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Staff User',
        email: 'staff-stats@example.com',
        passwordHash,
        role: 'department_staff',
      }),
    ]);

    const citizenRes = await request(app)
      .get('/api/v1/admin/stats')
      .set(
        'Authorization',
        `Bearer ${signAccessToken(String(citizen._id), citizen.role)}`,
      );
    expect(citizenRes.status).toBe(403);

    const staffRes = await request(app)
      .get('/api/v1/admin/stats')
      .set(
        'Authorization',
        `Bearer ${signAccessToken(String(staff._id), staff.role)}`,
      );
    expect(staffRes.status).toBe(403);
  });

  it('returns valid zero counts when database has no issues, citizens, staff, or departments', async () => {
    const { token } = await createAdminUser();

    const res = await request(app)
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      data: {
        totalIssues: 0,
        issuesByStatus: {
          open: 0,
          in_progress: 0,
          resolved: 0,
          closed: 0,
        },
        issuesByPriority: {
          low: 0,
          medium: 0,
          high: 0,
          critical: 0,
        },
        issuesByCategory: {
          roads: 0,
          water: 0,
          electricity: 0,
          sanitation: 0,
          public_safety: 0,
          parks: 0,
          other: 0,
        },
        issuesByDepartment: [],
        totalCitizens: 0,
        totalDepartmentStaff: 0,
        totalActiveDepartments: 0,
        totalResolved: 0,
        resolutionRate: 0,
        averageResolutionHours: 0,
      },
    });
    expect(res.body.data.monthlyTrends).toHaveLength(12);
  });

  it('accurately aggregates issues, departments (including unassigned), and active/role user counts without exposing sensitive data', async () => {
    const { token } = await createAdminUser();
    const passwordHash = await hashPassword('SeedStatsPass123!');

    const [roadsDept, waterDept] = await Promise.all([
      Department.create({
        name: 'Roads & Infrastructure',
        code: 'ROADS',
        description: 'Maintains roads',
        isActive: true,
      }),
      Department.create({
        name: 'Water Supply',
        code: 'WATER',
        description: 'Maintains water lines',
        isActive: true,
      }),
      Department.create({
        name: 'Archived Department',
        code: 'ARCH',
        description: 'Inactive department',
        isActive: false,
      }),
    ]);

    const [citizen1] = await Promise.all([
      User.create({
        name: 'Citizen One',
        email: 'c1-stats@example.com',
        passwordHash,
        role: 'citizen',
        isActive: true,
      }),
      User.create({
        name: 'Citizen Two (Inactive)',
        email: 'c2-stats@example.com',
        passwordHash,
        role: 'citizen',
        isActive: false,
      }),
      User.create({
        name: 'Staff One',
        email: 's1-stats@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: roadsDept._id,
        isActive: true,
      }),
    ]);

    await Issue.create([
      {
        title: 'Pothole on Main Road',
        description: 'Large pothole near traffic light.',
        category: 'roads',
        priority: 'high',
        status: 'open',
        location: { address: '1 Main Road', latitude: 12.97, longitude: 77.59 },
        creatorId: citizen1._id,
        departmentId: roadsDept._id,
      },
      {
        title: 'Broken curbstone',
        description: 'Curbstone collapsed near sidewalk.',
        category: 'roads',
        priority: 'medium',
        status: 'in_progress',
        location: { address: '2 Main Road', latitude: 12.97, longitude: 77.59 },
        creatorId: citizen1._id,
        departmentId: roadsDept._id,
      },
      {
        title: 'Leaking water valve',
        description: 'Valve leaking continuously.',
        category: 'water',
        priority: 'critical',
        status: 'resolved',
        location: { address: '3 Lake Road', latitude: 12.98, longitude: 77.6 },
        creatorId: citizen1._id,
        departmentId: waterDept._id,
      },
      {
        title: 'Unassigned streetlight outage',
        description: 'Streetlight out near park.',
        category: 'electricity',
        priority: 'low',
        status: 'closed',
        location: { address: '4 Park Road', latitude: 12.99, longitude: 77.61 },
        creatorId: citizen1._id,
        departmentId: null,
      },
    ]);

    const res = await request(app)
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.data).toMatchObject({
      totalIssues: 4,
      issuesByStatus: {
        open: 1,
        in_progress: 1,
        resolved: 1,
        closed: 1,
      },
      issuesByPriority: {
        low: 1,
        medium: 1,
        high: 1,
        critical: 1,
      },
      issuesByCategory: {
        roads: 2,
        water: 1,
        electricity: 1,
        sanitation: 0,
        public_safety: 0,
        parks: 0,
        other: 0,
      },
      totalCitizens: 2,
      totalDepartmentStaff: 1,
      totalActiveDepartments: 2,
    });

    expect(res.body.data.issuesByDepartment).toEqual(
      expect.arrayContaining([
        {
          departmentId: String(roadsDept._id),
          departmentName: 'Roads & Infrastructure',
          departmentCode: 'ROADS',
          count: 2,
        },
        {
          departmentId: String(waterDept._id),
          departmentName: 'Water Supply',
          departmentCode: 'WATER',
          count: 1,
        },
        {
          departmentId: null,
          departmentName: 'Unassigned',
          departmentCode: null,
          count: 1,
        },
      ]),
    );

    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('c1-stats@example.com');
  });
});
