import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Department, Issue, User, Vote } from '../models/index.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Milestone A: Upvoting State & Dashboard Server-Side Analytics', () => {
  let mongoReplSet: MongoMemoryReplSet;
  const app = createApp();

  beforeAll(async () => {
    mongoReplSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDatabase(mongoReplSet.getUri());
    await Promise.all([
      User.syncIndexes(),
      Department.syncIndexes(),
      Issue.syncIndexes(),
      Vote.syncIndexes(),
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
    if (mongoReplSet) {
      await mongoReplSet.stop();
    }
  });

  async function seedData() {
    const passwordHash = await hashPassword('MilestoneAPass123!');

    const [roadsDept, waterDept] = await Promise.all([
      Department.create({
        name: 'Roads & Infrastructure',
        code: 'ROADS',
        description: 'Roads',
      }),
      Department.create({
        name: 'Water Supply',
        code: 'WATER',
        description: 'Water',
      }),
    ]);

    const [citizenA, citizenB, roadsStaff, admin] = await Promise.all([
      User.create({
        name: 'Citizen A',
        email: 'citizena-ma@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Citizen B',
        email: 'citizenb-ma@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Roads Staff',
        email: 'roads-ma@civiic.gov',
        passwordHash,
        role: 'department_staff',
        departmentId: roadsDept._id,
      }),
      User.create({
        name: 'Admin User',
        email: 'admin-ma@civiic.gov',
        passwordHash,
        role: 'admin',
      }),
    ]);

    return {
      roadsDept,
      waterDept,
      citizenA,
      citizenB,
      roadsStaff,
      admin,
      tokens: {
        citizenA: signAccessToken(String(citizenA._id), citizenA.role),
        citizenB: signAccessToken(String(citizenB._id), citizenB.role),
        roadsStaff: signAccessToken(String(roadsStaff._id), roadsStaff.role),
        admin: signAccessToken(String(admin._id), admin.role),
      },
    };
  }

  describe('GET /api/v1/issues/:id hasUpvoted', () => {
    it('returns accurate per-citizen hasUpvoted state and omits it for unauthenticated/non-citizen callers', async () => {
      const { citizenA, tokens } = await seedData();

      const issue = await Issue.create({
        title: 'Broken street lamp',
        description: 'Lamp #7 is out.',
        category: 'electricity',
        status: 'open',
        location: { address: '7 Lamp St', latitude: 12.97, longitude: 77.59 },
        creatorId: citizenA._id,
      });

      // Unauthenticated -> hasUpvoted omitted
      const unauthRes = await request(app).get(`/api/v1/issues/${issue._id}`);
      expect(unauthRes.status).toBe(200);
      expect(unauthRes.body.data.issue.hasUpvoted).toBeUndefined();

      // Admin -> hasUpvoted omitted
      const adminRes = await request(app)
        .get(`/api/v1/issues/${issue._id}`)
        .set('Authorization', `Bearer ${tokens.admin}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.issue.hasUpvoted).toBeUndefined();

      // Citizen A before voting -> false
      const beforeRes = await request(app)
        .get(`/api/v1/issues/${issue._id}`)
        .set('Authorization', `Bearer ${tokens.citizenA}`);
      expect(beforeRes.status).toBe(200);
      expect(beforeRes.body.data.issue.hasUpvoted).toBe(false);

      // Citizen A upvotes -> true for A, false for B
      const upvoteRes = await request(app)
        .post(`/api/v1/issues/${issue._id}/upvote`)
        .set('Authorization', `Bearer ${tokens.citizenA}`);
      expect(upvoteRes.status).toBe(201);

      const afterARes = await request(app)
        .get(`/api/v1/issues/${issue._id}`)
        .set('Authorization', `Bearer ${tokens.citizenA}`);
      expect(afterARes.body.data.issue.hasUpvoted).toBe(true);
      expect(afterARes.body.data.issue.voteCount).toBe(1);

      const afterBRes = await request(app)
        .get(`/api/v1/issues/${issue._id}`)
        .set('Authorization', `Bearer ${tokens.citizenB}`);
      expect(afterBRes.body.data.issue.hasUpvoted).toBe(false);

      // Citizen A removes vote -> false
      const removeRes = await request(app)
        .delete(`/api/v1/issues/${issue._id}/upvote`)
        .set('Authorization', `Bearer ${tokens.citizenA}`);
      expect(removeRes.status).toBe(200);

      const finalARes = await request(app)
        .get(`/api/v1/issues/${issue._id}`)
        .set('Authorization', `Bearer ${tokens.citizenA}`);
      expect(finalARes.body.data.issue.hasUpvoted).toBe(false);
      expect(finalARes.body.data.issue.voteCount).toBe(0);
    });
  });

  describe('GET /api/v1/admin/stats monthly trends and resolution metrics', () => {
    it('aggregates 12-month trends, totalResolved, resolutionRate, and averageResolutionHours', async () => {
      const { citizenA, roadsDept, tokens } = await seedData();

      const now = new Date();
      const createdAtResolved = new Date(now.getTime() - 10 * 60 * 60 * 1000);

      const createdIssues = await Issue.create([
        {
          title: 'Open issue 1',
          description: 'Open description 1',
          category: 'roads',
          status: 'open',
          location: { address: '1 Rd', latitude: 12.97, longitude: 77.59 },
          creatorId: citizenA._id,
          departmentId: roadsDept._id,
        },
        {
          title: 'Resolved issue 1',
          description: 'Resolved description 1',
          category: 'roads',
          status: 'resolved',
          location: { address: '2 Rd', latitude: 12.97, longitude: 77.59 },
          creatorId: citizenA._id,
          departmentId: roadsDept._id,
        },
      ]);

      await Issue.collection.updateOne(
        { _id: createdIssues[1]._id },
        { $set: { createdAt: createdAtResolved, updatedAt: now } },
      );

      const res = await request(app)
        .get('/api/v1/admin/stats')
        .set('Authorization', `Bearer ${tokens.admin}`);

      expect(res.status).toBe(200);
      expect(res.body.data.totalIssues).toBe(2);
      expect(res.body.data.totalResolved).toBe(1);
      expect(res.body.data.resolutionRate).toBe(50);
      expect(res.body.data.averageResolutionHours).toBeGreaterThanOrEqual(9.5);
      expect(res.body.data.monthlyTrends).toHaveLength(12);
      const currentMonthTrend =
        res.body.data.monthlyTrends[res.body.data.monthlyTrends.length - 1];
      expect(currentMonthTrend.count).toBe(2);
      expect(currentMonthTrend.resolvedCount).toBe(1);
    });
  });

  describe('GET /api/v1/issues/my/stats and GET /api/v1/issues/department/stats', () => {
    it('computes Citizen statistics scoped strictly to the authenticated citizen', async () => {
      const { citizenA, citizenB, tokens } = await seedData();

      await Issue.create([
        {
          title: 'Citizen A open',
          description: 'Open issue by A',
          category: 'roads',
          status: 'open',
          location: { address: '1 A St', latitude: 12.97, longitude: 77.59 },
          creatorId: citizenA._id,
        },
        {
          title: 'Citizen A resolved',
          description: 'Resolved issue by A',
          category: 'roads',
          status: 'resolved',
          location: { address: '2 A St', latitude: 12.97, longitude: 77.59 },
          creatorId: citizenA._id,
        },
        {
          title: 'Citizen B open',
          description: 'Open issue by B',
          category: 'water',
          status: 'in_progress',
          location: { address: '3 B St', latitude: 12.97, longitude: 77.59 },
          creatorId: citizenB._id,
        },
      ]);

      const unauthRes = await request(app).get('/api/v1/issues/my/stats');
      expect(unauthRes.status).toBe(401);

      const resA = await request(app)
        .get('/api/v1/issues/my/stats')
        .set('Authorization', `Bearer ${tokens.citizenA}`);
      expect(resA.status).toBe(200);
      expect(resA.body.data).toEqual({
        totalIssues: 2,
        pendingIssues: 1,
        inProgressIssues: 0,
        resolvedIssues: 1,
        issuesByStatus: { open: 1, in_progress: 0, resolved: 1, closed: 0 },
      });
    });

    it('computes Staff statistics with department isolation and rejects citizens', async () => {
      const { citizenA, roadsDept, waterDept, roadsStaff, tokens } =
        await seedData();

      await Issue.create([
        {
          title: 'Roads assigned to me',
          description: 'Assigned to roadsStaff',
          category: 'roads',
          status: 'in_progress',
          location: { address: '1 R St', latitude: 12.97, longitude: 77.59 },
          creatorId: citizenA._id,
          departmentId: roadsDept._id,
          assigneeId: roadsStaff._id,
        },
        {
          title: 'Roads unassigned',
          description: 'In roads dept',
          category: 'roads',
          status: 'open',
          location: { address: '2 R St', latitude: 12.97, longitude: 77.59 },
          creatorId: citizenA._id,
          departmentId: roadsDept._id,
        },
        {
          title: 'Water issue excluded',
          description: 'In water dept',
          category: 'water',
          status: 'resolved',
          location: { address: '3 W St', latitude: 12.97, longitude: 77.59 },
          creatorId: citizenA._id,
          departmentId: waterDept._id,
        },
      ]);

      const unauthRes = await request(app).get('/api/v1/issues/department/stats');
      expect(unauthRes.status).toBe(401);

      const citizenRes = await request(app)
        .get('/api/v1/issues/department/stats')
        .set('Authorization', `Bearer ${tokens.citizenA}`);
      expect(citizenRes.status).toBe(403);

      const staffRes = await request(app)
        .get('/api/v1/issues/department/stats')
        .set('Authorization', `Bearer ${tokens.roadsStaff}`);
      expect(staffRes.status).toBe(200);
      expect(staffRes.body.data).toEqual({
        totalIssues: 2,
        assignedToMeCount: 1,
        pendingIssues: 1,
        inProgressIssues: 1,
        resolvedIssues: 0,
        issuesByStatus: { open: 1, in_progress: 1, resolved: 0, closed: 0 },
      });
    });
  });
});
