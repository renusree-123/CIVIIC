import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import {
  AuditLog,
  Comment,
  Department,
  Issue,
  User,
} from '../models/index.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Complaint Activity Timeline API (GET /api/v1/issues/:id/activity)', () => {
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

  async function seedActors() {
    const passwordHash = await hashPassword('ActivityPass123!');

    const [roadsDept, waterDept] = await Promise.all([
      Department.create({
        name: 'Roads & Infrastructure',
        code: 'ROADS',
        description: 'Road repairs',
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
        email: 'asha-activity@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Ravi Staff',
        email: 'ravi-activity@civiic.gov',
        passwordHash,
        role: 'department_staff',
        departmentId: roadsDept._id,
      }),
      User.create({
        name: 'Neha WaterStaff',
        email: 'neha-activity@civiic.gov',
        passwordHash,
        role: 'department_staff',
        departmentId: waterDept._id,
      }),
      User.create({
        name: 'Meera Admin',
        email: 'meera-activity@civiic.gov',
        passwordHash,
        role: 'admin',
      }),
    ]);

    return {
      roadsDept,
      waterDept,
      citizen,
      roadsStaff,
      waterStaff,
      admin,
      tokens: {
        citizen: signAccessToken(String(citizen._id), citizen.role),
        roadsStaff: signAccessToken(String(roadsStaff._id), roadsStaff.role),
        waterStaff: signAccessToken(String(waterStaff._id), waterStaff.role),
        admin: signAccessToken(String(admin._id), admin.role),
      },
    };
  }

  it('records and returns every lifecycle activity type in chronological order without exposing internal audit events', async () => {
    const { roadsDept, citizen, roadsStaff, admin, tokens } = await seedActors();

    // 1. Complaint created
    const createRes = await request(app)
      .post('/api/v1/issues')
      .set('Authorization', `Bearer ${tokens.citizen}`)
      .send({
        title: 'Collapsed storm drain',
        description: 'Drain cover collapsed on 3rd Cross.',
        category: 'roads',
        priority: 'high',
        location: {
          address: '3rd Cross Road',
          latitude: 12.9716,
          longitude: 77.5946,
        },
      });
    expect(createRes.status).toBe(201);
    const issueId = createRes.body.data.issue.id as string;

    // 2. Department & Staff assigned
    const assignRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        departmentId: String(roadsDept._id),
        assigneeId: String(roadsStaff._id),
      });
    expect(assignRes.status).toBe(200);

    // 3. Status changed (open -> in_progress)
    const inProgressRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`)
      .send({ status: 'in_progress' });
    expect(inProgressRes.status).toBe(200);

    // 4. Staff progress update (comment)
    const commentRes = await request(app)
      .post(`/api/v1/issues/${issueId}/comments`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`)
      .send({ content: 'Replacement grate ordered and crew on site.' });
    expect(commentRes.status).toBe(201);

    // 5. Complaint resolved (in_progress -> resolved)
    const resolvedRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`)
      .send({ status: 'resolved' });
    expect(resolvedRes.status).toBe(200);

    // 6. Complaint reopened (resolved -> in_progress)
    const reopenedRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ status: 'in_progress' });
    expect(reopenedRes.status).toBe(200);

    // Also create an internal security/moderation audit event on the same issue ID
    await AuditLog.create({
      action: 'internal.security_check',
      targetType: 'Issue',
      targetId: issueId,
      actorId: admin._id,
      changes: { secretFlag: true },
    });

    const activityRes = await request(app)
      .get(`/api/v1/issues/${issueId}/activity`)
      .set('Authorization', `Bearer ${tokens.citizen}`);

    expect(activityRes.status).toBe(200);
    expect(activityRes.body.status).toBe('ok');

    const activities = activityRes.body.data.activities as Array<{
      id: string;
      issueId: string;
      actionType: string;
      description: string;
      performedBy: { name: string; role: string } | null;
      timestamp: string;
      metadata: Record<string, string | null>;
    }>;

    expect(activities.map((a) => a.actionType)).toEqual([
      'complaint_created',
      'department_assigned',
      'staff_assigned',
      'status_changed',
      'staff_progress_update',
      'complaint_resolved',
      'complaint_reopened',
    ]);

    expect(activities[0]).toMatchObject({
      issueId,
      actionType: 'complaint_created',
      description: 'Complaint submitted',
      performedBy: { name: citizen.name, role: 'citizen' },
    });
    expect(activities[1].description).toContain('Roads & Infrastructure');
    expect(activities[2].description).toContain(roadsStaff.name);
    expect(activities[5].actionType).toBe('complaint_resolved');
    expect(activities[6].actionType).toBe('complaint_reopened');
    expect(JSON.stringify(activities)).not.toContain('internal.security_check');
    expect(JSON.stringify(activities)).not.toContain('secretFlag');
  });

  it('enforces role-based access: 401 unauthenticated, 403 unrelated staff, 200 department staff and admin', async () => {
    const { roadsDept, citizen, tokens } = await seedActors();

    const issue = await Issue.create({
      title: 'Broken curb',
      description: 'Curb damaged near intersection.',
      category: 'roads',
      status: 'open',
      location: { address: '10 Main St', latitude: 12.97, longitude: 77.59 },
      creatorId: citizen._id,
      departmentId: roadsDept._id,
    });

    const unauthRes = await request(app).get(
      `/api/v1/issues/${issue._id}/activity`,
    );
    expect(unauthRes.status).toBe(401);

    const unrelatedStaffRes = await request(app)
      .get(`/api/v1/issues/${issue._id}/activity`)
      .set('Authorization', `Bearer ${tokens.waterStaff}`);
    expect(unrelatedStaffRes.status).toBe(403);

    const roadsStaffRes = await request(app)
      .get(`/api/v1/issues/${issue._id}/activity`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`);
    expect(roadsStaffRes.status).toBe(200);
    expect(roadsStaffRes.body.data.activities).toEqual([]);

    const adminRes = await request(app)
      .get(`/api/v1/issues/${issue._id}/activity`)
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.activities).toEqual([]);
  });

  it('returns 400 for invalid issue ID and 404 for missing issue', async () => {
    const { tokens } = await seedActors();

    const invalidRes = await request(app)
      .get('/api/v1/issues/not-a-valid-id/activity')
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(invalidRes.status).toBe(400);

    const missingRes = await request(app)
      .get(`/api/v1/issues/${new mongoose.Types.ObjectId().toString()}/activity`)
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(missingRes.status).toBe(404);
  });
});
