import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
} from '../config/database.js';
import {
  AuditLog,
  Comment,
  Department,
  Issue,
  Notification,
  User,
  Vote,
} from '../models/index.js';

describe('MongoDB connection and models', () => {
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
      Vote.syncIndexes(),
      Notification.syncIndexes(),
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

  it('reports database as connected in health check', async () => {
    expect(getDatabaseStatus()).toBe('connected');

    const response = await request(app).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body.database).toBe('connected');
  });

  it('enforces Citizen, Department Staff, and Admin roles on User', async () => {
    const citizen = await User.create({
      name: 'Asha Citizen',
      email: 'asha@example.com',
      passwordHash: 'hashed-password-placeholder',
      role: 'citizen',
    });
    const staff = await User.create({
      name: 'Ravi Staff',
      email: 'ravi@example.com',
      passwordHash: 'hashed-password-placeholder',
      role: 'department_staff',
    });
    const admin = await User.create({
      name: 'Meera Admin',
      email: 'meera@example.com',
      passwordHash: 'hashed-password-placeholder',
      role: 'admin',
    });

    expect(citizen.role).toBe('citizen');
    expect(staff.role).toBe('department_staff');
    expect(admin.role).toBe('admin');

    await expect(
      User.create({
        name: 'Invalid Role User',
        email: 'invalid@example.com',
        passwordHash: 'hashed-password-placeholder',
        role: 'super_manager' as never,
      }),
    ).rejects.toThrow();
  });

  it('creates Department, Issue, Comment, Notification, and AuditLog with timestamps', async () => {
    const department = await Department.create({
      name: 'Roads & Infrastructure',
      code: 'roads',
      description: 'Handles road repairs, potholes, and street paving.',
      contactEmail: 'roads@civiic.local',
    });

    const citizen = await User.create({
      name: 'Kiran Citizen',
      email: 'kiran@example.com',
      passwordHash: 'hashed-password-placeholder',
      role: 'citizen',
    });

    const staff = await User.create({
      name: 'Dev Staff',
      email: 'dev@example.com',
      passwordHash: 'hashed-password-placeholder',
      role: 'department_staff',
      departmentId: department._id,
    });

    const issue = await Issue.create({
      title: 'Large pothole near Main Street junction',
      description:
        'A deep pothole has formed near the traffic signal causing traffic delays.',
      category: 'roads',
      images: ['https://example.com/pothole.jpg'],
      location: {
        address: '12 Main Street, Ward 4',
        ward: 'Ward 4',
        latitude: 12.9716,
        longitude: 77.5946,
      },
      priority: 'high',
      creatorId: citizen._id,
      assigneeId: staff._id,
      departmentId: department._id,
    });

    const comment = await Comment.create({
      issueId: issue._id,
      authorId: staff._id,
      content: 'Inspection scheduled for tomorrow morning.',
    });

    const notification = await Notification.create({
      userId: citizen._id,
      type: 'issue_assigned',
      subject: 'Your issue has been assigned',
      body: 'Roads & Infrastructure staff will inspect your report.',
    });

    const auditLog = await AuditLog.create({
      action: 'issue.assigned',
      targetType: 'Issue',
      targetId: issue._id,
      actorId: staff._id,
      changes: { status: { from: 'open', to: 'in_progress' } },
    });

    expect(department.code).toBe('ROADS');
    expect(issue.status).toBe('open');
    expect(issue.createdAt).toBeInstanceOf(Date);
    expect(comment.content).toContain('Inspection scheduled');
    expect(notification.isRead).toBe(false);
    expect(auditLog.action).toBe('issue.assigned');
  });

  it('enforces a unique vote per citizen per issue', async () => {
    const citizen1 = await User.create({
      name: 'Voter One',
      email: 'voter1@example.com',
      passwordHash: 'hashed-password-placeholder',
      role: 'citizen',
    });
    const citizen2 = await User.create({
      name: 'Voter Two',
      email: 'voter2@example.com',
      passwordHash: 'hashed-password-placeholder',
      role: 'citizen',
    });

    const issue = await Issue.create({
      title: 'Streetlight outage on Oak Avenue',
      description: 'Three consecutive streetlights are not working at night.',
      category: 'electricity',
      location: { address: '45 Oak Avenue' },
      creatorId: citizen1._id,
    });

    await Vote.create({ issueId: issue._id, voterId: citizen1._id });
    await Vote.create({ issueId: issue._id, voterId: citizen2._id });

    await expect(
      Vote.create({ issueId: issue._id, voterId: citizen1._id }),
    ).rejects.toMatchObject({ code: 11000 });
  });
});
