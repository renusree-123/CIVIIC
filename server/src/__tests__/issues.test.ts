import fs from 'node:fs/promises';
import path from 'node:path';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Department, Issue, User, Vote } from '../models/index.js';
import { DEFAULT_UPLOADS_DIR } from '../services/storage.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Civic Issue Management APIs', () => {
  let mongoServer: MongoMemoryReplSet;
  const app = createApp();
  const createdUploadFiles: string[] = [];

  beforeAll(async () => {
    mongoServer = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDatabase(mongoServer.getUri());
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
    await Promise.all(
      createdUploadFiles.map(async (urlPath) => {
        const filePath = path.join(
          DEFAULT_UPLOADS_DIR,
          path.basename(urlPath),
        );
        try {
          await fs.unlink(filePath);
        } catch {
          // Ignore if already deleted
        }
      }),
    );
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  async function seedActors() {
    const passwordHash = await hashPassword('TestPassword123!');

    const department = await Department.create({
      name: 'Roads & Infrastructure',
      code: 'ROADS',
      description: 'Maintains city roads and potholes',
    });

    const otherDepartment = await Department.create({
      name: 'Water Supply',
      code: 'WATER',
      description: 'Maintains water pipelines',
    });

    const [citizen1, citizen2, staff, otherStaff, admin] = await Promise.all([
      User.create({
        name: 'Asha Citizen',
        email: 'asha-issue@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Vikram Citizen',
        email: 'vikram-issue@example.com',
        passwordHash,
        role: 'citizen',
      }),
      User.create({
        name: 'Ravi Staff',
        email: 'ravi-staff@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: department._id,
      }),
      User.create({
        name: 'Neha WaterStaff',
        email: 'neha-water@example.com',
        passwordHash,
        role: 'department_staff',
        departmentId: otherDepartment._id,
      }),
      User.create({
        name: 'Meera Admin',
        email: 'meera-admin@example.com',
        passwordHash,
        role: 'admin',
      }),
    ]);

    return {
      department,
      otherDepartment,
      citizen1,
      citizen2,
      staff,
      otherStaff,
      admin,
      tokens: {
        citizen1: signAccessToken(String(citizen1._id), citizen1.role),
        citizen2: signAccessToken(String(citizen2._id), citizen2.role),
        staff: signAccessToken(String(staff._id), staff.role),
        otherStaff: signAccessToken(String(otherStaff._id), otherStaff.role),
        admin: signAccessToken(String(admin._id), admin.role),
      },
    };
  }

  it('allows a citizen to create an issue with Google Maps location and omits sensitive user data', async () => {
    const { tokens } = await seedActors();

    const response = await request(app)
      .post('/api/v1/issues')
      .set('Authorization', `Bearer ${tokens.citizen1}`)
      .send({
        title: 'Deep pothole near Central Market',
        description:
          'Large pothole causing two-wheeler accidents near the main gate.',
        category: 'roads',
        priority: 'high',
        location: {
          address: '14 Central Market Road',
          ward: 'Ward 7',
          latitude: 12.9716,
          longitude: 77.5946,
        },
      });

    expect(response.status).toBe(201);
    expect(response.body.status).toBe('ok');
    expect(response.body.data.issue).toMatchObject({
      title: 'Deep pothole near Central Market',
      category: 'roads',
      priority: 'high',
      status: 'open',
      voteCount: 0,
      location: {
        address: '14 Central Market Road',
        ward: 'Ward 7',
        latitude: 12.9716,
        longitude: 77.5946,
        coordinates: { lat: 12.9716, lng: 77.5946 },
        googleMapsUrl: 'https://www.google.com/maps?q=12.9716,77.5946',
      },
    });
    expect(response.body.data.issue.creator).toMatchObject({
      name: 'Asha Citizen',
      role: 'citizen',
    });
    expect(response.body.data.issue.creator.email).toBeUndefined();
    expect(response.body.data.issue.creator.passwordHash).toBeUndefined();
  });

  it('supports public issue listing with filtering/pagination and citizen own listing', async () => {
    const { tokens, citizen1, citizen2 } = await seedActors();

    await Issue.create([
      {
        title: 'Broken water pipe on Elm Street',
        description: 'Clean water has been leaking for two days continuously.',
        category: 'water',
        priority: 'high',
        location: { address: '10 Elm Street', latitude: 12.91, longitude: 77.61 },
        creatorId: citizen1._id,
      },
      {
        title: 'Streetlight outage in Park Lane',
        description: 'Four streetlights are dark along the pedestrian path.',
        category: 'electricity',
        priority: 'medium',
        location: { address: '22 Park Lane', latitude: 12.92, longitude: 77.62 },
        creatorId: citizen2._id,
      },
    ]);

    const publicRes = await request(app).get(
      '/api/v1/issues?category=water&page=1&limit=5',
    );
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.issues).toHaveLength(1);
    expect(publicRes.body.data.issues[0].category).toBe('water');
    expect(publicRes.body.data.pagination).toMatchObject({
      page: 1,
      limit: 5,
      total: 1,
      totalPages: 1,
    });

    const myRes = await request(app)
      .get('/api/v1/issues/my')
      .set('Authorization', `Bearer ${tokens.citizen1}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.data.issues).toHaveLength(1);
    expect(myRes.body.data.issues[0].title).toBe(
      'Broken water pipe on Elm Street',
    );
  });

  it('allows only Admin to assign issues and lets Department Staff view assigned department issues', async () => {
    const { tokens, citizen1, department, staff } = await seedActors();

    const issue = await Issue.create({
      title: 'Collapsed storm drain cover',
      description: 'Storm drain cover is broken and poses a hazard.',
      category: 'roads',
      location: { address: '88 River Road', latitude: 12.95, longitude: 77.58 },
      creatorId: citizen1._id,
    });

    // Citizen cannot assign
    const citizenAssign = await request(app)
      .patch(`/api/v1/issues/${issue._id}/assign`)
      .set('Authorization', `Bearer ${tokens.citizen1}`)
      .send({
        departmentId: String(department._id),
        assigneeId: String(staff._id),
      });
    expect(citizenAssign.status).toBe(403);

    // Admin assigns to department and staff
    const adminAssign = await request(app)
      .patch(`/api/v1/issues/${issue._id}/assign`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        departmentId: String(department._id),
        assigneeId: String(staff._id),
      });
    expect(adminAssign.status).toBe(200);
    expect(adminAssign.body.data.issue.department).toMatchObject({
      name: 'Roads & Infrastructure',
      code: 'ROADS',
    });
    expect(adminAssign.body.data.issue.assignee).toMatchObject({
      name: 'Ravi Staff',
      role: 'department_staff',
    });

    // Department staff sees the assigned issue
    const deptIssues = await request(app)
      .get('/api/v1/issues/department')
      .set('Authorization', `Bearer ${tokens.staff}`);
    expect(deptIssues.status).toBe(200);
    expect(deptIssues.body.data.issues).toHaveLength(1);

    // Staff from another department does not see it
    const otherDeptIssues = await request(app)
      .get('/api/v1/issues/department')
      .set('Authorization', `Bearer ${tokens.otherStaff}`);
    expect(otherDeptIssues.status).toBe(200);
    expect(otherDeptIssues.body.data.issues).toHaveLength(0);
  });

  it('enforces role permissions and valid transitions on status updates', async () => {
    const { tokens, citizen1, department, staff } = await seedActors();

    const issue = await Issue.create({
      title: 'Overflowing garbage bin near school',
      description: 'Waste has not been collected for three days.',
      category: 'sanitation',
      location: { address: '5 School Road', latitude: 12.96, longitude: 77.59 },
      creatorId: citizen1._id,
      departmentId: department._id,
      assigneeId: staff._id,
    });

    // Citizen cannot update status
    const citizenRes = await request(app)
      .patch(`/api/v1/issues/${issue._id}/status`)
      .set('Authorization', `Bearer ${tokens.citizen1}`)
      .send({ status: 'in_progress' });
    expect(citizenRes.status).toBe(403);

    // Unassigned other department staff cannot update status
    const otherStaffRes = await request(app)
      .patch(`/api/v1/issues/${issue._id}/status`)
      .set('Authorization', `Bearer ${tokens.otherStaff}`)
      .send({ status: 'in_progress' });
    expect(otherStaffRes.status).toBe(403);

    // Assigned department staff moves open -> in_progress -> resolved
    const inProgressRes = await request(app)
      .patch(`/api/v1/issues/${issue._id}/status`)
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({ status: 'in_progress' });
    expect(inProgressRes.status).toBe(200);
    expect(inProgressRes.body.data.issue.status).toBe('in_progress');

    // Invalid transition: in_progress -> open is rejected
    const invalidRes = await request(app)
      .patch(`/api/v1/issues/${issue._id}/status`)
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({ status: 'open' });
    expect(invalidRes.status).toBe(400);

    // Admin closes resolved issue
    await request(app)
      .patch(`/api/v1/issues/${issue._id}/status`)
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({ status: 'resolved' });

    const closedRes = await request(app)
      .patch(`/api/v1/issues/${issue._id}/status`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ status: 'closed' });
    expect(closedRes.status).toBe(200);
    expect(closedRes.body.data.issue.status).toBe('closed');
  });

  it('handles upvoting, duplicate upvote rejection, and vote removal', async () => {
    const { tokens, citizen1 } = await seedActors();

    const issue = await Issue.create({
      title: 'Damaged footpath tiles',
      description: 'Pedestrian tiles are loose and hazardous near the bus stop.',
      category: 'roads',
      location: { address: '30 Bus Stand Road', latitude: 12.93, longitude: 77.6 },
      creatorId: citizen1._id,
    });

    const firstVote = await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens.citizen1}`);
    expect(firstVote.status).toBe(201);
    expect(firstVote.body.data.voteCount).toBe(1);

    const duplicateVote = await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens.citizen1}`);
    expect(duplicateVote.status).toBe(409);

    const secondCitizenVote = await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens.citizen2}`);
    expect(secondCitizenVote.status).toBe(201);
    expect(secondCitizenVote.body.data.voteCount).toBe(2);

    const removeVote = await request(app)
      .delete(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens.citizen1}`);
    expect(removeVote.status).toBe(200);
    expect(removeVote.body.data.voteCount).toBe(1);
  });

  it('supports comment creation, listing, and admin moderation', async () => {
    const { tokens, citizen1 } = await seedActors();

    const issue = await Issue.create({
      title: 'Fallen tree branch blocking lane',
      description: 'A large branch fell during the storm and blocks traffic.',
      category: 'parks',
      location: { address: '19 Green Avenue', latitude: 12.94, longitude: 77.61 },
      creatorId: citizen1._id,
    });

    const commentRes = await request(app)
      .post(`/api/v1/issues/${issue._id}/comments`)
      .set('Authorization', `Bearer ${tokens.citizen2}`)
      .send({ content: 'Please clear this before evening rush hour.' });
    expect(commentRes.status).toBe(201);
    expect(commentRes.body.data.comment.content).toBe(
      'Please clear this before evening rush hour.',
    );

    const listRes = await request(app).get(`/api/v1/issues/${issue._id}/comments`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.comments).toHaveLength(1);

    const commentId = commentRes.body.data.comment.id as string;

    // Citizen cannot moderate comments
    const citizenDelete = await request(app)
      .delete(`/api/v1/issues/${issue._id}/comments/${commentId}`)
      .set('Authorization', `Bearer ${tokens.citizen1}`);
    expect(citizenDelete.status).toBe(403);

    // Admin can moderate comments
    const adminDelete = await request(app)
      .delete(`/api/v1/issues/${issue._id}/comments/${commentId}`)
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(adminDelete.status).toBe(200);
  });

  it('stores valid uploaded images via Multer and rejects invalid file types or excess files', async () => {
    const { tokens } = await seedActors();
    const validPngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );

    // Valid image upload
    const uploadRes = await request(app)
      .post('/api/v1/issues')
      .set('Authorization', `Bearer ${tokens.citizen1}`)
      .field('title', 'Flooded intersection after rain')
      .field(
        'description',
        'Water logging at the intersection makes crossing impossible.',
      )
      .field('category', 'roads')
      .field('address', '77 Market Cross')
      .field('latitude', '12.9716')
      .field('longitude', '77.5946')
      .attach('images', validPngBuffer, {
        filename: 'evidence.png',
        contentType: 'image/png',
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.issue.images).toHaveLength(1);
    const storedUrl = uploadRes.body.data.issue.images[0] as string;
    createdUploadFiles.push(storedUrl);
    expect(storedUrl).toMatch(/^\/uploads\/.+\.png$/);

    // Verify file actually exists on disk
    const storedPath = path.join(DEFAULT_UPLOADS_DIR, path.basename(storedUrl));
    const stat = await fs.stat(storedPath);
    expect(stat.size).toBeGreaterThan(0);

    // Invalid file type rejected
    const invalidTypeRes = await request(app)
      .post('/api/v1/issues')
      .set('Authorization', `Bearer ${tokens.citizen1}`)
      .field('title', 'Invalid attachment test')
      .field('description', 'Testing rejection of non-image file upload.')
      .field('category', 'other')
      .field('address', '10 Test Road')
      .field('latitude', '12.97')
      .field('longitude', '77.59')
      .attach('images', Buffer.from('not an image'), {
        filename: 'script.txt',
        contentType: 'text/plain',
      });

    expect(invalidTypeRes.status).toBe(400);
    expect(invalidTypeRes.body.message).toContain('Invalid image type');

    // More than 5 images rejected
    const tooManyReq = request(app)
      .post('/api/v1/issues')
      .set('Authorization', `Bearer ${tokens.citizen1}`)
      .field('title', 'Too many images test')
      .field('description', 'Testing rejection of more than 5 images.')
      .field('category', 'other')
      .field('address', '10 Test Road')
      .field('latitude', '12.97')
      .field('longitude', '77.59');

    for (let i = 0; i < 6; i += 1) {
      tooManyReq.attach('images', validPngBuffer, {
        filename: `img-${i}.png`,
        contentType: 'image/png',
      });
    }

    const tooManyRes = await tooManyReq;
    expect(tooManyRes.status).toBe(400);
  });

  it('rejects unauthenticated requests to protected issue endpoints', async () => {
    const createRes = await request(app).post('/api/v1/issues').send({});
    expect(createRes.status).toBe(401);

    const myRes = await request(app).get('/api/v1/issues/my');
    expect(myRes.status).toBe(401);

    const deptRes = await request(app).get('/api/v1/issues/department');
    expect(deptRes.status).toBe(401);
  });
});
