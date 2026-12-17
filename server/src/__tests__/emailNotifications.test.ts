import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import type { Transporter } from 'nodemailer';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { validateEnv } from '../config/env.js';
import {
  Department,
  Issue,
  Notification,
  User,
} from '../models/index.js';
import {
  isEmailConfigured,
  sendEmail,
  setEmailTransporterForTesting,
} from '../services/emailService.js';
import { createNotificationsSafely } from '../services/notificationService.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';
import { buildComplaintEmailHtml } from '../utils/emailTemplates.js';

describe('Email Notification System', () => {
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

  afterEach(() => {
    setEmailTransporterForTesting(null);
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  async function seedActors() {
    const passwordHash = await hashPassword('EmailPass123!');
    const dept = await Department.create({
      name: 'Water Supply',
      code: 'WATER',
      description: 'Municipal water',
    });

    const [citizen, staff, admin, inactiveAdmin] = await Promise.all([
      User.create({
        name: 'Asha Citizen',
        email: 'asha-email@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Ravi Staff',
        email: 'ravi-email@civiic.gov',
        passwordHash,
        role: 'department_staff',
        departmentId: dept._id,
      }),
      User.create({
        name: 'Meera Admin',
        email: 'meera-email@civiic.gov',
        passwordHash,
        role: 'admin',
        isActive: true,
      }),
      User.create({
        name: 'Inactive Admin',
        email: 'inactive-admin@civiic.gov',
        passwordHash,
        role: 'admin',
        isActive: false,
      }),
    ]);

    return {
      dept,
      citizen,
      staff,
      admin,
      inactiveAdmin,
      tokens: {
        citizen: signAccessToken(String(citizen._id), citizen.role),
        staff: signAccessToken(String(staff._id), staff.role),
        admin: signAccessToken(String(admin._id), admin.role),
      },
    };
  }

  it('validates SMTP environment configuration and handles unconfigured SMTP gracefully', async () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
        JWT_SECRET: 'a-very-long-development-secret-at-least-32-chars',
        SMTP_USER: 'smtp-user',
      }),
    ).toThrow(/Both SMTP_USER and SMTP_PASS/);

    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
        JWT_SECRET: 'a-very-long-development-secret-at-least-32-chars',
        SMTP_USER: 'smtp-user',
        SMTP_PASS: 'smtp-pass',
      }),
    ).toThrow(/SMTP_HOST is required/);

    const validSmtpEnv = validateEnv({
      NODE_ENV: 'production',
      JWT_SECRET: 'super-secure-production-key-at-least-32-chars',
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_USER: 'mailer',
      SMTP_PASS: 'secret-pass',
      SMTP_FROM: 'CIVIIC <alerts@civiic.gov>',
    });
    expect(validSmtpEnv.SMTP_HOST).toBe('smtp.example.com');
    expect(validSmtpEnv.SMTP_PORT).toBe(587);

    setEmailTransporterForTesting(null);
    expect(isEmailConfigured()).toBe(false);
    const unconfiguredRes = await sendEmail({
      to: 'user@example.com',
      subject: 'Test',
      html: '<p>Test</p>',
      text: 'Test',
    });
    expect(unconfiguredRes).toEqual({ sent: false, reason: 'not_configured' });
  });

  it('escapes dynamic HTML content in email templates', () => {
    const { html } = buildComplaintEmailHtml({
      recipientName: '<script>alert(1)</script>',
      title: 'Status <Updated>',
      description: 'Details with "quotes" & tags',
      issueId: 'iss-1',
      issueTitle: '<img src=x onerror=alert(1)>',
      actionUrl: 'http://localhost:5173/issues/iss-1',
      details: [{ label: 'Status', value: '<b>Open</b>' }],
    });

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('http://localhost:5173/issues/iss-1');
  });

  it('delivers emails for all complaint lifecycle events to the correct recipients', async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: 'msg-1' });
    setEmailTransporterForTesting({ sendMail } as unknown as Transporter);

    const { dept, citizen, staff, admin, inactiveAdmin, tokens } =
      await seedActors();

    // 1. New complaint -> active admin only
    const createRes = await request(app)
      .post('/api/v1/issues')
      .set('Authorization', `Bearer ${tokens.citizen}`)
      .send({
        title: 'Water main burst',
        description: 'Main line leaking on 5th Ave.',
        category: 'water',
        priority: 'critical',
        location: { address: '5th Ave', latitude: 12.97, longitude: 77.59 },
      });
    expect(createRes.status).toBe(201);
    const issueId = createRes.body.data.issue.id as string;

    await vi.waitFor(() => {
      expect(sendMail).toHaveBeenCalledTimes(1);
    });
    expect(sendMail.mock.calls[0][0].to).toBe(admin.email);
    expect(sendMail.mock.calls[0][0].to).not.toBe(inactiveAdmin.email);
    expect(sendMail.mock.calls[0][0].html).toContain(
      `/admin/issues/${issueId}`,
    );

    sendMail.mockClear();

    // 2. Assignment -> assigned staff + citizen
    const assignRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        departmentId: String(dept._id),
        assigneeId: String(staff._id),
      });
    expect(assignRes.status).toBe(200);

    await vi.waitFor(() => {
      expect(sendMail).toHaveBeenCalledTimes(2);
    });
    const assignRecipients = sendMail.mock.calls.map((c) => c[0].to as string);
    expect(assignRecipients.sort()).toEqual(
      [citizen.email, staff.email].sort(),
    );

    sendMail.mockClear();

    // 3. Status update -> citizen
    const inProgressRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({ status: 'in_progress' });
    expect(inProgressRes.status).toBe(200);

    await vi.waitFor(() => {
      expect(sendMail).toHaveBeenCalledTimes(1);
    });
    expect(sendMail.mock.calls[0][0].to).toBe(citizen.email);
    expect(sendMail.mock.calls[0][0].subject).toContain('Complaint Status Updated');

    sendMail.mockClear();

    // 4. Staff progress update -> citizen
    const commentRes = await request(app)
      .post(`/api/v1/issues/${issueId}/comments`)
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({ content: 'Valve isolated and repair underway.' });
    expect(commentRes.status).toBe(201);

    await vi.waitFor(() => {
      expect(sendMail).toHaveBeenCalledTimes(1);
    });
    expect(sendMail.mock.calls[0][0].to).toBe(citizen.email);
    expect(sendMail.mock.calls[0][0].subject).toContain('Staff Progress Update');

    sendMail.mockClear();

    // 5. Resolved -> citizen
    const resolveRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({ status: 'resolved' });
    expect(resolveRes.status).toBe(200);

    await vi.waitFor(() => {
      expect(sendMail).toHaveBeenCalledTimes(1);
    });
    expect(sendMail.mock.calls[0][0].subject).toContain('Complaint Resolved');

    sendMail.mockClear();

    // 6. Reopened -> citizen
    const reopenRes = await request(app)
      .patch(`/api/v1/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ status: 'in_progress' });
    expect(reopenRes.status).toBe(200);

    await vi.waitFor(() => {
      expect(sendMail).toHaveBeenCalledTimes(1);
    });
    expect(sendMail.mock.calls[0][0].subject).toContain('Complaint Reopened');
  });

  it('prevents duplicate emails for the same event and does not break APIs when SMTP fails', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const sendMail = vi
      .fn()
      .mockRejectedValueOnce(new Error('SMTP connection refused'))
      .mockResolvedValue({ messageId: 'msg-ok' });
    setEmailTransporterForTesting({ sendMail } as unknown as Transporter);

    const { admin, tokens } = await seedActors();

    // Issue creation still succeeds with 201 even when SMTP fails
    const createRes = await request(app)
      .post('/api/v1/issues')
      .set('Authorization', `Bearer ${tokens.citizen}`)
      .send({
        title: 'Streetlight flickering',
        description: 'Lamp #14 flickering at night.',
        category: 'electricity',
        priority: 'medium',
        location: { address: '14 Elm St', latitude: 12.97, longitude: 77.59 },
      });
    expect(createRes.status).toBe(201);

    await vi.waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Email delivery failed: SMTP connection refused'),
      );
    });

    sendMail.mockClear();

    // Duplicate eventKey sends only 1 email
    const fakeIssueId = new mongoose.Types.ObjectId().toString();
    await createNotificationsSafely([
      {
        userId: String(admin._id),
        type: 'issue_created',
        subject: 'New Complaint Submitted',
        body: 'Duplicate email test',
        issueId: fakeIssueId,
        eventKey: `dedupe-email:${fakeIssueId}`,
        sendEmail: true,
        emailContext: { issueTitle: 'Duplicate email test' },
      },
    ]);
    await createNotificationsSafely([
      {
        userId: String(admin._id),
        type: 'issue_created',
        subject: 'New Complaint Submitted',
        body: 'Duplicate email test',
        issueId: fakeIssueId,
        eventKey: `dedupe-email:${fakeIssueId}`,
        sendEmail: true,
        emailContext: { issueTitle: 'Duplicate email test' },
      },
    ]);

    await vi.waitFor(() => {
      expect(sendMail).toHaveBeenCalledTimes(1);
    });
  });
});
