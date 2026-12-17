import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Comment, Department, Issue, User } from '../models/index.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Department-Level Authorization & Filtering', () => {
  let mongoServer: MongoMemoryServer;
  const app = createApp();

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([
      User.syncIndexes(),
      Department.syncIndexes(),
      Issue.syncIndexes(),
      Comment.syncIndexes(),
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

  async function seedDepartmentScenario() {
    const passwordHash = await hashPassword('DeptAuthPass123!');

    const [roadsDept, waterDept] = await Promise.all([
      Department.create({
        name: 'Roads & Infrastructure',
        code: 'ROADS',
        description: 'Road maintenance',
      }),
      Department.create({
        name: 'Water Supply',
        code: 'WATER',
        description: 'Water pipelines',
      }),
    ]);

    const [citizen, roadsStaff, waterStaff, admin] = await Promise.all([
      User.create({
        name: 'Asha Citizen',
        email: 'asha-dept@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Ravi RoadsStaff',
        email: 'ravi-dept@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: roadsDept._id,
      }),
      User.create({
        name: 'Neha WaterStaff',
        email: 'neha-dept@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: waterDept._id,
      }),
      User.create({
        name: 'Meera Admin',
        email: 'meera-dept@example.com',
        passwordHash,
        role: 'admin',
      }),
    ]);

    const roadsDeptIssue = await Issue.create({
      title: 'Pothole near Bridge Gate',
      description: 'Deep pothole on the main bridge approach.',
      category: 'roads',
      status: 'open',
      location: { address: '1 Bridge Road', latitude: 12.97, longitude: 77.59 },
      creatorId: citizen._id,
      departmentId: roadsDept._id,
    });

    const directlyAssignedIssue = await Issue.create({
      title: 'Cross-department drainage inspection',
      description: 'Assigned directly to Roads staff for inspection.',
      category: 'water',
      status: 'in_progress',
      location: { address: '2 Canal Road', latitude: 12.98, longitude: 77.6 },
      creatorId: citizen._id,
      departmentId: waterDept._id,
      assigneeId: roadsStaff._id,
    });

    const waterDeptIssue = await Issue.create({
      title: 'Broken water main near Bridge Plaza',
      description: 'Water main leaking near the bridge.',
      category: 'water',
      status: 'open',
      location: { address: '3 Bridge Plaza', latitude: 12.99, longitude: 77.61 },
      creatorId: citizen._id,
      departmentId: waterDept._id,
    });

    const closedIssue = await Issue.create({
      title: 'Resolved and closed streetlight issue',
      description: 'Previously fixed and closed.',
      category: 'electricity',
      status: 'closed',
      location: { address: '4 Lamp Street', latitude: 12.96, longitude: 77.58 },
      creatorId: citizen._id,
      departmentId: roadsDept._id,
      assigneeId: roadsStaff._id,
    });

    return {
      roadsDept,
      waterDept,
      citizen,
      roadsStaff,
      waterStaff,
      admin,
      roadsDeptIssue,
      directlyAssignedIssue,
      waterDeptIssue,
      closedIssue,
      tokens: {
        citizen: signAccessToken(String(citizen._id), citizen.role),
        roadsStaff: signAccessToken(String(roadsStaff._id), roadsStaff.role),
        waterStaff: signAccessToken(String(waterStaff._id), waterStaff.role),
        admin: signAccessToken(String(admin._id), admin.role),
      },
    };
  }

  it('allows department staff to comment on an issue in their department', async () => {
    const { tokens, roadsDeptIssue } = await seedDepartmentScenario();

    const res = await request(app)
      .post(`/api/v1/issues/${roadsDeptIssue._id}/comments`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`)
      .send({ content: 'Roads crew dispatched.' });

    expect(res.status).toBe(201);
    expect(res.body.data.comment.content).toBe('Roads crew dispatched.');
  });

  it('allows department staff to comment on a directly assigned issue', async () => {
    const { tokens, directlyAssignedIssue } = await seedDepartmentScenario();

    const res = await request(app)
      .post(`/api/v1/issues/${directlyAssignedIssue._id}/comments`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`)
      .send({ content: 'Inspecting drainage joint today.' });

    expect(res.status).toBe(201);
    expect(res.body.data.comment.content).toBe(
      'Inspecting drainage joint today.',
    );
  });

  it('rejects department staff commenting on another department issue with 403', async () => {
    const { tokens, waterDeptIssue } = await seedDepartmentScenario();

    const res = await request(app)
      .post(`/api/v1/issues/${waterDeptIssue._id}/comments`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`)
      .send({ content: 'Should not be allowed.' });

    expect(res.status).toBe(403);
    expect(res.body.message).toContain('Forbidden');
  });

  it('allows Admin to comment on any issue and Citizen to comment on open/public issues', async () => {
    const { tokens, waterDeptIssue } = await seedDepartmentScenario();

    const adminRes = await request(app)
      .post(`/api/v1/issues/${waterDeptIssue._id}/comments`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ content: 'Admin priority note.' });
    expect(adminRes.status).toBe(201);

    const citizenRes = await request(app)
      .post(`/api/v1/issues/${waterDeptIssue._id}/comments`)
      .set('Authorization', `Bearer ${tokens.citizen}`)
      .send({ content: 'Water pressure is still low.' });
    expect(citizenRes.status).toBe(201);
  });

  it('prevents citizen and staff comments on closed issues while keeping admin moderation available', async () => {
    const { tokens, closedIssue } = await seedDepartmentScenario();

    const citizenClosed = await request(app)
      .post(`/api/v1/issues/${closedIssue._id}/comments`)
      .set('Authorization', `Bearer ${tokens.citizen}`)
      .send({ content: 'Trying to comment on closed issue.' });
    expect(citizenClosed.status).toBe(409);
    expect(citizenClosed.body.message).toContain('closed issue');

    const staffClosed = await request(app)
      .post(`/api/v1/issues/${closedIssue._id}/comments`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`)
      .send({ content: 'Staff comment on closed issue.' });
    expect(staffClosed.status).toBe(409);

    // Admin can still comment and moderate comments on a closed issue
    const adminClosed = await request(app)
      .post(`/api/v1/issues/${closedIssue._id}/comments`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ content: 'Admin archival moderation note.' });
    expect(adminClosed.status).toBe(201);

    const commentId = adminClosed.body.data.comment.id as string;
    const adminDelete = await request(app)
      .delete(`/api/v1/issues/${closedIssue._id}/comments/${commentId}`)
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(adminDelete.status).toBe(200);
  });

  it('combines department search with access restrictions without leaking other departments', async () => {
    const { tokens, roadsDeptIssue } = await seedDepartmentScenario();

    // Both roadsDeptIssue and waterDeptIssue contain "Bridge" in their title
    const res = await request(app)
      .get('/api/v1/issues/department?search=Bridge')
      .set('Authorization', `Bearer ${tokens.roadsStaff}`);

    expect(res.status).toBe(200);
    expect(res.body.data.issues).toHaveLength(1);
    expect(res.body.data.issues[0].id).toBe(String(roadsDeptIssue._id));
  });

  it('prevents client-supplied departmentId query filter from widening staff access', async () => {
    const { tokens, waterDept, directlyAssignedIssue } =
      await seedDepartmentScenario();

    // Roads staff requests ?departmentId=<waterDept>
    // Should only see directlyAssignedIssue (assigned to them), NOT waterDeptIssue
    const res = await request(app)
      .get(`/api/v1/issues/department?departmentId=${waterDept._id}`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`);

    expect(res.status).toBe(200);
    expect(res.body.data.issues).toHaveLength(1);
    expect(res.body.data.issues[0].id).toBe(String(directlyAssignedIssue._id));
  });

  describe('GET /api/v1/issues/department with assignedToMe', () => {
    it('returns only issues assigned to the requesting staff member, excluding colleague and unassigned department issues', async () => {
      const { roadsDept, citizen, roadsStaff, tokens } =
        await seedDepartmentScenario();

      const colleague = await User.create({
        name: 'Colleague RoadsStaff',
        email: 'colleague-roads@example.com',
        passwordHash: await hashPassword('DeptAuthPass123!'),
        role: 'department_staff',
        departmentId: roadsDept._id,
      });

      await Issue.create({
        title: 'Colleague assigned road repair',
        description: 'Assigned to another staff member in Roads.',
        category: 'roads',
        status: 'open',
        priority: 'high',
        location: { address: '5 Market Road', latitude: 12.95, longitude: 77.57 },
        creatorId: citizen._id,
        departmentId: roadsDept._id,
        assigneeId: colleague._id,
      });

      // assignedToMe=true: only roadsStaff's assigned issues (directlyAssignedIssue & closedIssue)
      const assignedRes = await request(app)
        .get('/api/v1/issues/department?assignedToMe=true')
        .set('Authorization', `Bearer ${tokens.roadsStaff}`);

      expect(assignedRes.status).toBe(200);
      expect(assignedRes.body.data.pagination.total).toBe(2);
      const assignedIds = (
        assignedRes.body.data.issues as Array<{ id: string; assignee?: { id: string } }>
      ).map((item) => item.id);
      expect(assignedIds).toHaveLength(2);
      expect(
        (assignedRes.body.data.issues as Array<{ assignee?: { id: string } }>).every(
          (item) => item.assignee?.id === String(roadsStaff._id),
        ),
      ).toBe(true);

      // assignedToMe=false and omitted preserve full department queue (roadsDeptIssue + colleagueIssue + directlyAssignedIssue + closedIssue = 4)
      const falseRes = await request(app)
        .get('/api/v1/issues/department?assignedToMe=false')
        .set('Authorization', `Bearer ${tokens.roadsStaff}`);
      expect(falseRes.status).toBe(200);
      expect(falseRes.body.data.pagination.total).toBe(4);

      const omittedRes = await request(app)
        .get('/api/v1/issues/department')
        .set('Authorization', `Bearer ${tokens.roadsStaff}`);
      expect(omittedRes.status).toBe(200);
      expect(omittedRes.body.data.pagination.total).toBe(4);
    });

    it('combines assignedToMe=true with status, priority, pagination, and department access restrictions', async () => {
      const { roadsDept, waterDept, citizen, roadsStaff, tokens } =
        await seedDepartmentScenario();

      const targetIssue = await Issue.create({
        title: 'High priority sinkhole',
        description: 'Urgent sinkhole assigned to roadsStaff.',
        category: 'roads',
        status: 'in_progress',
        priority: 'high',
        location: { address: '10 Ring Road', latitude: 12.94, longitude: 77.56 },
        creatorId: citizen._id,
        departmentId: roadsDept._id,
        assigneeId: roadsStaff._id,
      });

      await Issue.create({
        title: 'Low priority curb paint',
        description: 'Non-urgent curb painting assigned to roadsStaff.',
        category: 'roads',
        status: 'in_progress',
        priority: 'low',
        location: { address: '11 Ring Road', latitude: 12.94, longitude: 77.56 },
        creatorId: citizen._id,
        departmentId: roadsDept._id,
        assigneeId: roadsStaff._id,
      });

      // Filter by status=in_progress & priority=high & assignedToMe=true with pagination
      const filteredRes = await request(app)
        .get(
          '/api/v1/issues/department?assignedToMe=true&status=in_progress&priority=high&page=1&limit=1',
        )
        .set('Authorization', `Bearer ${tokens.roadsStaff}`);

      expect(filteredRes.status).toBe(200);
      expect(filteredRes.body.data.issues).toHaveLength(1);
      expect(filteredRes.body.data.issues[0].id).toBe(String(targetIssue._id));
      expect(filteredRes.body.data.pagination).toEqual({
        page: 1,
        limit: 1,
        total: 1,
        totalPages: 1,
      });

      // Client-supplied departmentId cannot widen access when assignedToMe=true
      const widenedAttempt = await request(app)
        .get(
          `/api/v1/issues/department?assignedToMe=true&departmentId=${waterDept._id}`,
        )
        .set('Authorization', `Bearer ${tokens.roadsStaff}`);

      expect(widenedAttempt.status).toBe(200);
      // Only directlyAssignedIssue belongs to waterDept AND is assigned to roadsStaff
      expect(widenedAttempt.body.data.pagination.total).toBe(1);
      expect(widenedAttempt.body.data.issues[0].assignee.id).toBe(
        String(roadsStaff._id),
      );
    });

    it('rejects invalid assignedToMe values with 400 and preserves admin behavior', async () => {
      const { admin, citizen, roadsDept, tokens } =
        await seedDepartmentScenario();

      const invalidRes = await request(app)
        .get('/api/v1/issues/department?assignedToMe=maybe')
        .set('Authorization', `Bearer ${tokens.roadsStaff}`);
      expect(invalidRes.status).toBe(400);

      // Admin sees all issues when assignedToMe is omitted
      const adminAllRes = await request(app)
        .get('/api/v1/issues/department')
        .set('Authorization', `Bearer ${tokens.admin}`);
      expect(adminAllRes.status).toBe(200);
      expect(adminAllRes.body.data.pagination.total).toBe(4);

      // Admin with assignedToMe=true sees only issues assigned to admin
      const adminAssignedIssue = await Issue.create({
        title: 'Admin escalated review',
        description: 'Issue assigned directly to admin.',
        category: 'other',
        status: 'open',
        location: { address: '12 Civic Center', latitude: 12.97, longitude: 77.59 },
        creatorId: citizen._id,
        departmentId: roadsDept._id,
        assigneeId: admin._id,
      });

      const adminAssignedRes = await request(app)
        .get('/api/v1/issues/department?assignedToMe=true')
        .set('Authorization', `Bearer ${tokens.admin}`);
      expect(adminAssignedRes.status).toBe(200);
      expect(adminAssignedRes.body.data.pagination.total).toBe(1);
      expect(adminAssignedRes.body.data.issues[0].id).toBe(
        String(adminAssignedIssue._id),
      );
    });
  });
});
