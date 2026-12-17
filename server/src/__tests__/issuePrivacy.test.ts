import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Comment, Department, Issue, User } from '../models/index.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Public Issue & Comment Response Privacy', () => {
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

  async function seedScenario() {
    const passwordHash = await hashPassword('PrivacyPass123!');

    const [roadsDept, waterDept] = await Promise.all([
      Department.create({
        name: 'Roads & Infrastructure',
        code: 'ROADS',
        description: 'Maintains roads',
      }),
      Department.create({
        name: 'Water Supply',
        code: 'WATER',
        description: 'Maintains water',
      }),
    ]);

    const [creator, otherCitizen, assignedStaff, otherStaff, admin] =
      await Promise.all([
        User.create({
          name: 'Asha Citizen',
          email: 'asha-private@example.com',
          phone: '+919999999999',
          passwordHash,
          role: 'citizen',
        }),
        User.create({
          name: 'Other Citizen',
          email: 'other-private@example.com',
          passwordHash,
          role: 'citizen',
        }),
        User.create({
          name: 'Ravi RoadsStaff',
          email: 'ravi-private@example.com',
          passwordHash,
          role: 'department_staff',
          departmentId: roadsDept._id,
        }),
        User.create({
          name: 'Neha WaterStaff',
          email: 'neha-private@example.com',
          passwordHash,
          role: 'department_staff',
          departmentId: waterDept._id,
        }),
        User.create({
          name: 'Meera Admin',
          email: 'meera-private@example.com',
          passwordHash,
          role: 'admin',
        }),
      ]);

    const issue = await Issue.create({
      title: 'Exposed manhole near apartment gate',
      description: 'Manhole cover is missing outside the residential gate.',
      category: 'roads',
      priority: 'high',
      status: 'in_progress',
      voteCount: 3,
      images: ['/uploads/sample-image.jpg'],
      location: {
        address: 'Flat 4B, 182 Secret Street, Indiranagar',
        ward: 'Indiranagar Ward 82',
        latitude: 12.978369,
        longitude: 77.640836,
      },
      creatorId: creator._id,
      departmentId: roadsDept._id,
      assigneeId: assignedStaff._id,
    });

    await Comment.create({
      issueId: issue._id,
      authorId: creator._id,
      content: 'Please place a barricade around this urgently.',
    });

    return {
      issue,
      roadsDept,
      creator,
      assignedStaff,
      tokens: {
        creator: signAccessToken(String(creator._id), creator.role),
        otherCitizen: signAccessToken(
          String(otherCitizen._id),
          otherCitizen.role,
        ),
        assignedStaff: signAccessToken(
          String(assignedStaff._id),
          assignedStaff.role,
        ),
        otherStaff: signAccessToken(String(otherStaff._id), otherStaff.role),
        admin: signAccessToken(String(admin._id), admin.role),
      },
    };
  }

  function assertPublicSanitizedIssue(issuePayload: Record<string, unknown>) {
    expect(issuePayload.title).toBe('Exposed manhole near apartment gate');
    expect(issuePayload.description).toBe(
      'Manhole cover is missing outside the residential gate.',
    );
    expect(issuePayload.category).toBe('roads');
    expect(issuePayload.status).toBe('in_progress');
    expect(issuePayload.priority).toBe('high');
    expect(issuePayload.voteCount).toBe(3);
    expect(issuePayload.images).toEqual(['/uploads/sample-image.jpg']);

    const location = issuePayload.location as Record<string, unknown>;
    expect(location.address).toBeUndefined();
    expect(location.latitude).toBeUndefined();
    expect(location.longitude).toBeUndefined();
    expect(location.coordinates).toBeUndefined();
    expect(location.ward).toBe('Indiranagar Ward 82');
    expect(location.approximateLocation).toBe('Indiranagar Ward 82');
    expect(location.approximateCoordinates).toEqual({ lat: 12.98, lng: 77.64 });
    expect(location.googleMapsUrl).toBe(
      'https://www.google.com/maps?q=12.98,77.64',
    );

    const creator = issuePayload.creator as Record<string, unknown>;
    expect(creator).toEqual({ name: 'Asha Citizen' });
    expect(creator.id).toBeUndefined();
    expect(creator.email).toBeUndefined();
    expect(creator.phone).toBeUndefined();
    expect(creator.passwordHash).toBeUndefined();
    expect(creator.isActive).toBeUndefined();

    expect(issuePayload.assignee).toBeUndefined();

    const department = issuePayload.department as Record<string, unknown>;
    expect(department).toEqual({
      name: 'Roads & Infrastructure',
      code: 'ROADS',
    });
    expect(department.id).toBeUndefined();
  }

  it('sanitizes public issue list responses', async () => {
    await seedScenario();

    const res = await request(app).get('/api/v1/issues');
    expect(res.status).toBe(200);
    expect(res.body.data.issues).toHaveLength(1);
    assertPublicSanitizedIssue(res.body.data.issues[0]);
  });

  it('sanitizes public issue detail responses for unauthenticated and unrelated citizen callers', async () => {
    const { issue, tokens } = await seedScenario();

    const unauthRes = await request(app).get(`/api/v1/issues/${issue._id}`);
    expect(unauthRes.status).toBe(200);
    assertPublicSanitizedIssue(unauthRes.body.data.issue);

    const otherCitizenRes = await request(app)
      .get(`/api/v1/issues/${issue._id}`)
      .set('Authorization', `Bearer ${tokens.otherCitizen}`);
    expect(otherCitizenRes.status).toBe(200);
    assertPublicSanitizedIssue(otherCitizenRes.body.data.issue);
  });

  it('provides full operational details to Admin and relevant Department Staff, but not unrelated staff', async () => {
    const { issue, roadsDept, creator, assignedStaff, tokens } =
      await seedScenario();

    for (const token of [tokens.admin, tokens.assignedStaff]) {
      const res = await request(app)
        .get(`/api/v1/issues/${issue._id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.issue.location).toEqual({
        address: 'Flat 4B, 182 Secret Street, Indiranagar',
        ward: 'Indiranagar Ward 82',
        latitude: 12.978369,
        longitude: 77.640836,
        coordinates: { lat: 12.978369, lng: 77.640836 },
        googleMapsUrl: 'https://www.google.com/maps?q=12.978369,77.640836',
      });
      expect(res.body.data.issue.creator.id).toBe(String(creator._id));
      expect(res.body.data.issue.assignee.id).toBe(String(assignedStaff._id));
      expect(res.body.data.issue.department.id).toBe(String(roadsDept._id));
    }

    const unrelatedStaffRes = await request(app)
      .get(`/api/v1/issues/${issue._id}`)
      .set('Authorization', `Bearer ${tokens.otherStaff}`);
    expect(unrelatedStaffRes.status).toBe(200);
    assertPublicSanitizedIssue(unrelatedStaffRes.body.data.issue);
  });

  it('allows citizens to view their own full issue details', async () => {
    const { issue, creator, tokens } = await seedScenario();

    const detailRes = await request(app)
      .get(`/api/v1/issues/${issue._id}`)
      .set('Authorization', `Bearer ${tokens.creator}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.issue.location.address).toBe(
      'Flat 4B, 182 Secret Street, Indiranagar',
    );
    expect(detailRes.body.data.issue.location.latitude).toBe(12.978369);
    expect(detailRes.body.data.issue.creator.id).toBe(String(creator._id));

    const myRes = await request(app)
      .get('/api/v1/issues/my')
      .set('Authorization', `Bearer ${tokens.creator}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.data.issues[0].location.address).toBe(
      'Flat 4B, 182 Secret Street, Indiranagar',
    );
  });

  it('omits internal user IDs and private info from public comment responses', async () => {
    const { issue } = await seedScenario();

    const res = await request(app).get(`/api/v1/issues/${issue._id}/comments`);
    expect(res.status).toBe(200);
    expect(res.body.data.comments).toHaveLength(1);

    const comment = res.body.data.comments[0];
    expect(comment.content).toBe(
      'Please place a barricade around this urgently.',
    );
    expect(comment.author).toEqual({
      name: 'Asha Citizen',
      role: 'citizen',
    });
    expect(comment.author.id).toBeUndefined();
    expect(comment.author.email).toBeUndefined();
    expect(comment.author.phone).toBeUndefined();
    expect(comment.author.passwordHash).toBeUndefined();
  });
});
