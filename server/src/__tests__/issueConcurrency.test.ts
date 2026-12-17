import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { AuditLog, Department, Issue, User } from '../models/index.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Issue Assignment & Status Update Concurrency', () => {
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

  async function seedActorsAndIssue() {
    const passwordHash = await hashPassword('ConcurrencyPass123!');

    const [roadsDept, waterDept] = await Promise.all([
      Department.create({
        name: 'Roads & Infrastructure',
        code: 'ROADS',
        description: 'Road repairs and paving',
      }),
      Department.create({
        name: 'Water Supply',
        code: 'WATER',
        description: 'Water pipeline maintenance',
      }),
    ]);

    const [citizen, roadsStaff, waterStaff, admin] = await Promise.all([
      User.create({
        name: 'Asha Citizen',
        email: 'asha-conc@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Ravi RoadsStaff',
        email: 'ravi-conc@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: roadsDept._id,
      }),
      User.create({
        name: 'Neha WaterStaff',
        email: 'neha-conc@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: waterDept._id,
      }),
      User.create({
        name: 'Meera Admin',
        email: 'meera-conc@example.com',
        passwordHash,
        role: 'admin',
      }),
    ]);

    const issue = await Issue.create({
      title: 'Burst main valve at North Square',
      description: 'Water is flooding the intersection near North Square.',
      category: 'water',
      location: { address: '1 North Square', latitude: 12.97, longitude: 77.59 },
      creatorId: citizen._id,
      status: 'open',
    });

    return {
      roadsDept,
      waterDept,
      citizen,
      roadsStaff,
      waterStaff,
      admin,
      issue,
      tokens: {
        citizen: signAccessToken(String(citizen._id), citizen.role),
        roadsStaff: signAccessToken(String(roadsStaff._id), roadsStaff.role),
        waterStaff: signAccessToken(String(waterStaff._id), waterStaff.role),
        admin: signAccessToken(String(admin._id), admin.role),
      },
    };
  }

  it('performs a normal status update and records an AuditLog entry', async () => {
    const { tokens, roadsDept, roadsStaff, issue } = await seedActorsAndIssue();

    await Issue.findByIdAndUpdate(issue._id, {
      departmentId: roadsDept._id,
      assigneeId: roadsStaff._id,
    });

    const res = await request(app)
      .patch(`/api/v1/issues/${issue._id}/status`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`)
      .send({ status: 'in_progress' });

    expect(res.status).toBe(200);
    expect(res.body.data.issue.status).toBe('in_progress');

    const logs = await AuditLog.find({
      targetId: issue._id,
      action: 'issue.status_updated',
    });
    expect(logs).toHaveLength(1);
    expect(logs[0].changes).toEqual({
      status: { from: 'open', to: 'in_progress' },
    });
  });

  it('rejects an invalid status transition with 400 and writes no AuditLog', async () => {
    const { tokens, issue } = await seedActorsAndIssue();

    await Issue.findByIdAndUpdate(issue._id, { status: 'closed' });

    const res = await request(app)
      .patch(`/api/v1/issues/${issue._id}/status`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ status: 'open' });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Invalid status transition');

    const logs = await AuditLog.countDocuments({ targetId: issue._id });
    expect(logs).toBe(0);
  });

  it('resolves two concurrent status updates with one 200 and one 409 Conflict and 1 AuditLog', async () => {
    const { tokens, roadsDept, roadsStaff, issue } = await seedActorsAndIssue();

    await Issue.findByIdAndUpdate(issue._id, {
      departmentId: roadsDept._id,
      assigneeId: roadsStaff._id,
    });

    const [res1, res2] = await Promise.all([
      request(app)
        .patch(`/api/v1/issues/${issue._id}/status`)
        .set('Authorization', `Bearer ${tokens.roadsStaff}`)
        .send({ status: 'in_progress' }),
      request(app)
        .patch(`/api/v1/issues/${issue._id}/status`)
        .set('Authorization', `Bearer ${tokens.admin}`)
        .send({ status: 'resolved' }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const conflictRes = res1.status === 409 ? res1 : res2;
    expect(conflictRes.body.message).toContain('modified concurrently');

    const logs = await AuditLog.find({
      targetId: issue._id,
      action: 'issue.status_updated',
    });
    expect(logs).toHaveLength(1);

    const updatedIssue = await Issue.findById(issue._id);
    expect(updatedIssue?.__v).toBe(1);
    expect(logs[0].changes).toEqual({
      status: { from: 'open', to: updatedIssue?.status },
    });
  });

  it('performs a normal assignment and records an AuditLog entry', async () => {
    const { tokens, roadsDept, roadsStaff, issue } = await seedActorsAndIssue();

    const res = await request(app)
      .patch(`/api/v1/issues/${issue._id}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        departmentId: String(roadsDept._id),
        assigneeId: String(roadsStaff._id),
      });

    expect(res.status).toBe(200);
    expect(res.body.data.issue.department.id).toBe(String(roadsDept._id));
    expect(res.body.data.issue.assignee.id).toBe(String(roadsStaff._id));

    const logs = await AuditLog.find({
      targetId: issue._id,
      action: 'issue.assigned',
    });
    expect(logs).toHaveLength(1);
  });

  it('resolves two concurrent assignment updates with one 200 and one 409 Conflict and 1 AuditLog', async () => {
    const { tokens, roadsDept, waterDept, roadsStaff, waterStaff, issue } =
      await seedActorsAndIssue();

    const [res1, res2] = await Promise.all([
      request(app)
        .patch(`/api/v1/issues/${issue._id}/assign`)
        .set('Authorization', `Bearer ${tokens.admin}`)
        .send({
          departmentId: String(roadsDept._id),
          assigneeId: String(roadsStaff._id),
        }),
      request(app)
        .patch(`/api/v1/issues/${issue._id}/assign`)
        .set('Authorization', `Bearer ${tokens.admin}`)
        .send({
          departmentId: String(waterDept._id),
          assigneeId: String(waterStaff._id),
        }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const conflictRes = res1.status === 409 ? res1 : res2;
    expect(conflictRes.body.message).toContain('modified concurrently');

    const logs = await AuditLog.find({
      targetId: issue._id,
      action: 'issue.assigned',
    });
    expect(logs).toHaveLength(1);

    const updatedIssue = await Issue.findById(issue._id);
    expect(updatedIssue?.__v).toBe(1);
    expect(logs[0].changes).toEqual({
      departmentId: { from: null, to: String(updatedIssue?.departmentId) },
      assigneeId: { from: null, to: String(updatedIssue?.assigneeId) },
    });
  });

  it('rejects unauthorized assignment attempts from citizen and department_staff', async () => {
    const { tokens, roadsDept, roadsStaff, issue } = await seedActorsAndIssue();

    const citizenRes = await request(app)
      .patch(`/api/v1/issues/${issue._id}/assign`)
      .set('Authorization', `Bearer ${tokens.citizen}`)
      .send({
        departmentId: String(roadsDept._id),
        assigneeId: String(roadsStaff._id),
      });
    expect(citizenRes.status).toBe(403);

    const staffRes = await request(app)
      .patch(`/api/v1/issues/${issue._id}/assign`)
      .set('Authorization', `Bearer ${tokens.roadsStaff}`)
      .send({
        departmentId: String(roadsDept._id),
        assigneeId: String(roadsStaff._id),
      });
    expect(staffRes.status).toBe(403);

    const logs = await AuditLog.countDocuments({ targetId: issue._id });
    expect(logs).toBe(0);
  });
});
