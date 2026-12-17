import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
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
import { Issue, User, Vote } from '../models/index.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Vote Consistency, Transactions, and Concurrency', () => {
  let mongoReplSet: MongoMemoryReplSet;
  const app = createApp();

  beforeAll(async () => {
    mongoReplSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDatabase(mongoReplSet.getUri());
    await Promise.all([
      User.syncIndexes(),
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

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoReplSet) {
      await mongoReplSet.stop();
    }
  });

  async function seedCitizensAndIssue(citizenCount = 5) {
    const passwordHash = await hashPassword('VoteTestPass123!');
    const citizens = await Promise.all(
      Array.from({ length: citizenCount }, (_, idx) =>
        User.create({
          name: `Citizen ${idx + 1}`,
          email: `vote-citizen-${idx + 1}@example.com`,
          passwordHash,
          role: 'citizen',
        }),
      ),
    );

    const issue = await Issue.create({
      title: 'Concurrency test street repair',
      description: 'Testing atomic vote counting and transaction rollbacks.',
      category: 'roads',
      location: { address: '100 Concurrency Way', latitude: 12.97, longitude: 77.59 },
      creatorId: citizens[0]._id,
    });

    const tokens = citizens.map((c) => signAccessToken(String(c._id), c.role));

    return { citizens, tokens, issue };
  }

  it('handles a successful upvote and increments voteCount atomically', async () => {
    const { tokens, issue } = await seedCitizensAndIssue(1);

    const res = await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[0]}`);

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      issueId: String(issue._id),
      voteCount: 1,
    });

    const refreshed = await Issue.findById(issue._id);
    const voteDocs = await Vote.countDocuments({ issueId: issue._id });
    expect(refreshed?.voteCount).toBe(1);
    expect(voteDocs).toBe(1);
  });

  it('rejects duplicate upvote with HTTP 409 without changing voteCount', async () => {
    const { tokens, issue } = await seedCitizensAndIssue(1);

    await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[0]}`);

    const dup = await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[0]}`);

    expect(dup.status).toBe(409);
    expect(dup.body.message).toContain('already upvoted');

    const refreshed = await Issue.findById(issue._id);
    const voteDocs = await Vote.countDocuments({ issueId: issue._id });
    expect(refreshed?.voteCount).toBe(1);
    expect(voteDocs).toBe(1);
  });

  it('handles successful vote removal and decrements voteCount atomically', async () => {
    const { tokens, issue } = await seedCitizensAndIssue(1);

    await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[0]}`);

    const del = await request(app)
      .delete(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[0]}`);

    expect(del.status).toBe(200);
    expect(del.body.data).toEqual({
      issueId: String(issue._id),
      voteCount: 0,
    });

    const refreshed = await Issue.findById(issue._id);
    const voteDocs = await Vote.countDocuments({ issueId: issue._id });
    expect(refreshed?.voteCount).toBe(0);
    expect(voteDocs).toBe(0);
  });

  it('returns 404 when removing a nonexistent vote and leaves voteCount unchanged', async () => {
    const { tokens, issue } = await seedCitizensAndIssue(2);

    // Citizen 0 upvotes so voteCount is 1
    await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[0]}`);

    // Citizen 1 tries to remove a vote they never cast
    const del = await request(app)
      .delete(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[1]}`);

    expect(del.status).toBe(404);

    const refreshed = await Issue.findById(issue._id);
    expect(refreshed?.voteCount).toBe(1);
  });

  it('rolls back Vote creation if Issue.voteCount increment fails', async () => {
    const { tokens, issue } = await seedCitizensAndIssue(1);

    vi.spyOn(Issue, 'findByIdAndUpdate').mockRejectedValueOnce(
      new Error('Simulated increment failure'),
    );

    const res = await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[0]}`);

    expect(res.status).toBe(500);

    const refreshed = await Issue.findById(issue._id);
    const voteDocs = await Vote.countDocuments({ issueId: issue._id });
    expect(refreshed?.voteCount).toBe(0);
    expect(voteDocs).toBe(0);
  });

  it('rolls back Vote deletion if Issue.voteCount would become negative or decrement fails', async () => {
    const { citizens, tokens, issue } = await seedCitizensAndIssue(1);

    // Artificially insert a Vote while Issue.voteCount remains 0
    await Vote.create({ issueId: issue._id, voterId: citizens[0]._id });

    const res = await request(app)
      .delete(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[0]}`);

    expect(res.status).toBe(500);

    const refreshed = await Issue.findById(issue._id);
    const voteDocs = await Vote.countDocuments({ issueId: issue._id });
    expect(refreshed?.voteCount).toBe(0);
    expect(voteDocs).toBe(1);
  });

  it('handles concurrent upvotes from the same citizen safely (1 succeeds, others 409)', async () => {
    const { tokens, issue } = await seedCitizensAndIssue(1);

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/v1/issues/${issue._id}/upvote`)
          .set('Authorization', `Bearer ${tokens[0]}`),
      ),
    );

    const createdCount = responses.filter((r) => r.status === 201).length;
    const conflictCount = responses.filter((r) => r.status === 409).length;

    expect(createdCount).toBe(1);
    expect(conflictCount).toBe(4);

    const refreshed = await Issue.findById(issue._id);
    const voteDocs = await Vote.countDocuments({ issueId: issue._id });
    expect(refreshed?.voteCount).toBe(1);
    expect(voteDocs).toBe(1);
  });

  it('handles concurrent upvotes from different citizens accurately', async () => {
    const { tokens, issue } = await seedCitizensAndIssue(5);

    const responses = await Promise.all(
      tokens.map((token) =>
        request(app)
          .post(`/api/v1/issues/${issue._id}/upvote`)
          .set('Authorization', `Bearer ${token}`),
      ),
    );

    for (const res of responses) {
      expect(res.status).toBe(201);
    }

    const refreshed = await Issue.findById(issue._id);
    const voteDocs = await Vote.countDocuments({ issueId: issue._id });
    expect(refreshed?.voteCount).toBe(5);
    expect(voteDocs).toBe(5);
  });

  it('maintains voteCount === Vote count during concurrent upvote and removal operations', async () => {
    const { tokens, issue } = await seedCitizensAndIssue(4);

    // Pre-seed votes for citizens 0 and 1
    await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[0]}`);
    await request(app)
      .post(`/api/v1/issues/${issue._id}/upvote`)
      .set('Authorization', `Bearer ${tokens[1]}`);

    // Concurrently: citizens 0 & 1 remove votes, citizens 2 & 3 add votes
    const responses = await Promise.all([
      request(app)
        .delete(`/api/v1/issues/${issue._id}/upvote`)
        .set('Authorization', `Bearer ${tokens[0]}`),
      request(app)
        .delete(`/api/v1/issues/${issue._id}/upvote`)
        .set('Authorization', `Bearer ${tokens[1]}`),
      request(app)
        .post(`/api/v1/issues/${issue._id}/upvote`)
        .set('Authorization', `Bearer ${tokens[2]}`),
      request(app)
        .post(`/api/v1/issues/${issue._id}/upvote`)
        .set('Authorization', `Bearer ${tokens[3]}`),
    ]);

    expect(responses[0].status).toBe(200);
    expect(responses[1].status).toBe(200);
    expect(responses[2].status).toBe(201);
    expect(responses[3].status).toBe(201);

    const refreshed = await Issue.findById(issue._id);
    const voteDocs = await Vote.countDocuments({ issueId: issue._id });
    expect(refreshed?.voteCount).toBe(2);
    expect(voteDocs).toBe(2);
  });
});
