import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import {
  Department,
  Issue,
  Notification,
  User,
} from '../models/index.js';
import { createNotificationsSafely } from '../services/notificationService.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Notification Center APIs & Event Triggers', () => {
  let mongoServer: MongoMemoryServer;
  const app = createApp();

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await Promise.all([
      User.syncIndexes(),
      Department.syncIndexes(),
      Issue.syncIndexes(),
      Notification.syncIndexes(),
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

  async function seedUsersAndDepts() {
    const passwordHash = await hashPassword('NotifyPass123!');

    const roadsDept = await Department.create({
      name: 'Roads & Infrastructure',
      code: 'ROADS',
      description: 'Road maintenance',
    });

    const [citizen, assignedStaff, deptColleague, admin] = await Promise.all([
      User.create({
        name: 'Asha Citizen',
        email: 'asha-notify@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Ravi Staff',
        email: 'ravi-notify@civiic.gov',
        passwordHash,
        role: 'department_staff',
        departmentId: roadsDept._id,
      }),
      User.create({
        name: 'Sita Colleague',
        email: 'sita-notify@civiic.gov',
        passwordHash,
        role: 'department_staff',
        departmentId: roadsDept._id,
      }),
      User.create({
        name: 'Meera Admin',
        email: 'meera-notify@civiic.gov',
        passwordHash,
        role: 'admin',
      }),
    ]);

    return {
      roadsDept,
      citizen,
      assignedStaff,
      deptColleague,
      admin,
      tokens: {
        citizen: signAccessToken(String(citizen._id), citizen.role),
        assignedStaff: signAccessToken(
          String(assignedStaff._id),
          assignedStaff.role,
        ),
        deptColleague: signAccessToken(
          String(deptColleague._id),
          deptColleague.role,
        ),
        admin: signAccessToken(String(admin._id), admin.role),
      },
    };
  }

  it('generates notifications for creation, assignment, status changes, staff updates, resolution, and reopening', async () => {
    const { roadsDept, assignedStaff, tokens } = await seedUsersAndDepts();

    // 1. Citizen submits complaint -> Admin notified
    const createRes = await request(app)
      .post('/api/v1/issues')
      .set('Authorization', `Bearer ${tokens.citizen}`)
      .send({
        title: 'Broken bridge railing',
        description: 'Railing damaged on east approach.',
        category: 'roads',
        priority: 'high',
        location: {
          address: '10 Bridge Road',
          latitude: 12.97,
          longitude: 77.59,
        },
      });
    expect(createRes.status).toBe(201);
    const issueId = createRes.body.data.issue.id as string;

    const adminListRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(adminListRes.status).toBe(200);
    expect(adminListRes.body.data.unreadCount).toBe(1);
    expect(adminListRes.body.data.notifications[0]).toMatchObject({
      type: 'issue_created',
      subject: 'New Complaint Submitted',
      issueId,
      isRead: false,
    });

    // 2. Admin assigns department and staff -> assignedStaff, deptColleague, and citizen notified
    const assignRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        departmentId: String(roadsDept._id),
        assigneeId: String(assignedStaff._id),
      });
    expect(assignRes.status).toBe(200);

    const staffListRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokens.assignedStaff}`);
    expect(staffListRes.status).toBe(200);
    expect(staffListRes.body.data.notifications[0]).toMatchObject({
      type: 'issue_assigned',
      subject: 'Complaint Assigned to You',
      issueId,
    });

    const colleagueListRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokens.deptColleague}`);
    expect(colleagueListRes.status).toBe(200);
    expect(colleagueListRes.body.data.notifications[0]).toMatchObject({
      type: 'issue_assigned',
      subject: 'Department Assigned to Complaint',
      issueId,
    });

    // 3. Staff updates status (open -> in_progress)
    const inProgressRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${tokens.assignedStaff}`)
      .send({ status: 'in_progress' });
    expect(inProgressRes.status).toBe(200);

    // 4. Staff posts progress update comment
    const commentRes = await request(app)
      .post(`/api/v1/issues/${issueId}/comments`)
      .set('Authorization', `Bearer ${tokens.assignedStaff}`)
      .send({ content: 'Welding crew scheduled for tomorrow.' });
    expect(commentRes.status).toBe(201);

    // 5. Staff resolves complaint
    const resolveRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${tokens.assignedStaff}`)
      .send({ status: 'resolved' });
    expect(resolveRes.status).toBe(200);

    // 6. Admin reopens complaint (resolved -> in_progress)
    const reopenRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ status: 'in_progress' });
    expect(reopenRes.status).toBe(200);

    const citizenNotifsRes = await request(app)
      .get('/api/v1/notifications?limit=20')
      .set('Authorization', `Bearer ${tokens.citizen}`);
    expect(citizenNotifsRes.status).toBe(200);
    const subjects = (
      citizenNotifsRes.body.data.notifications as Array<{ subject: string }>
    ).map((n) => n.subject);
    expect(subjects).toEqual([
      'Complaint Reopened',
      'Complaint Resolved',
      'Staff Progress Update',
      'Complaint Status Updated',
      'Complaint Assigned',
    ]);
    expect(citizenNotifsRes.body.data.unreadCount).toBe(5);
  });

  it('supports unreadOnly filter, pagination, mark one read, and mark all read', async () => {
    const { citizen, tokens } = await seedUsersAndDepts();

    await Notification.create([
      {
        userId: citizen._id,
        type: 'status_updated',
        subject: 'Update 1',
        body: 'First update',
        isRead: false,
      },
      {
        userId: citizen._id,
        type: 'status_updated',
        subject: 'Update 2',
        body: 'Second update',
        isRead: false,
      },
      {
        userId: citizen._id,
        type: 'comment_added',
        subject: 'Update 3',
        body: 'Third update',
        isRead: true,
        readAt: new Date(),
      },
    ]);

    const unreadRes = await request(app)
      .get('/api/v1/notifications?unreadOnly=true&page=1&limit=1')
      .set('Authorization', `Bearer ${tokens.citizen}`);
    expect(unreadRes.status).toBe(200);
    expect(unreadRes.body.data.notifications).toHaveLength(1);
    expect(unreadRes.body.data.unreadCount).toBe(2);
    expect(unreadRes.body.data.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });

    const firstId = unreadRes.body.data.notifications[0].id as string;
    const markOneRes = await request(app)
      .patch(`/api/v1/notifications/${firstId}/read`)
      .set('Authorization', `Bearer ${tokens.citizen}`);
    expect(markOneRes.status).toBe(200);
    expect(markOneRes.body.data.notification.isRead).toBe(true);
    expect(markOneRes.body.data.unreadCount).toBe(1);

    const markAllRes = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${tokens.citizen}`);
    expect(markAllRes.status).toBe(200);
    expect(markAllRes.body.data).toEqual({ updatedCount: 1, unreadCount: 0 });
  });

  it('prevents unauthorized access, handles invalid/missing IDs, and prevents duplicate event notifications', async () => {
    const { citizen, admin, tokens } = await seedUsersAndDepts();

    const unauthRes = await request(app).get('/api/v1/notifications');
    expect(unauthRes.status).toBe(401);

    const citizenNotif = await Notification.create({
      userId: citizen._id,
      type: 'system',
      subject: 'Private alert',
      body: 'Only for citizen',
    });

    // Admin cannot mark citizen's notification as read
    const forbiddenRes = await request(app)
      .patch(`/api/v1/notifications/${citizenNotif._id}/read`)
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(forbiddenRes.status).toBe(403);

    const invalidIdRes = await request(app)
      .patch('/api/v1/notifications/invalid-id/read')
      .set('Authorization', `Bearer ${tokens.citizen}`);
    expect(invalidIdRes.status).toBe(400);

    const missingIdRes = await request(app)
      .patch(
        `/api/v1/notifications/${new mongoose.Types.ObjectId().toString()}/read`,
      )
      .set('Authorization', `Bearer ${tokens.citizen}`);
    expect(missingIdRes.status).toBe(404);

    // Duplicate eventKey prevention
    await createNotificationsSafely([
      {
        userId: String(admin._id),
        type: 'issue_created',
        subject: 'Duplicate test',
        body: 'First',
        eventKey: 'dedupe:event:1',
      },
    ]);
    await createNotificationsSafely([
      {
        userId: String(admin._id),
        type: 'issue_created',
        subject: 'Duplicate test',
        body: 'Second',
        eventKey: 'dedupe:event:1',
      },
    ]);

    const count = await Notification.countDocuments({
      userId: admin._id,
      eventKey: 'dedupe:event:1',
    });
    expect(count).toBe(1);
  });
});
