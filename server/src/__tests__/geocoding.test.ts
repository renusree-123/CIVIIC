import { MongoMemoryServer } from 'mongodb-memory-server';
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
import { User } from '../models/index.js';
import {
  resetGeocodingStateForTesting,
  setGeocodingFetcherForTesting,
} from '../services/geocodingService.js';
import { hashPassword, signAccessToken } from '../utils/auth.js';

describe('Nominatim Geocoding Proxy API (/api/v1/geocoding)', () => {
  let mongoServer: MongoMemoryServer;
  const app = createApp();
  let citizenToken = '';

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await User.syncIndexes();
  });

  beforeEach(async () => {
    resetGeocodingStateForTesting();
    const collections = mongoose.connection.collections;
    await Promise.all(
      Object.values(collections).map((collection) => collection.deleteMany({})),
    );
    const passwordHash = await hashPassword('GeocodingPass123!');
    const citizen = await User.create({
      name: 'Geocoding Citizen',
      email: 'geo@example.com',
      passwordHash,
      role: 'citizen',
      isActive: true,
    });
    citizenToken = signAccessToken(String(citizen._id), citizen.role);
  });

  afterEach(() => {
    setGeocodingFetcherForTesting(null);
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('requires authentication and validates search/reverse query parameters', async () => {
    const unauth = await request(app).get('/api/v1/geocoding/search?q=MG+Road');
    expect(unauth.status).toBe(401);

    const shortQuery = await request(app)
      .get('/api/v1/geocoding/search?q=a')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(shortQuery.status).toBe(400);

    const invalidCoords = await request(app)
      .get('/api/v1/geocoding/reverse?lat=120&lng=250')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(invalidCoords.status).toBe(400);
  });

  it('sends identifiable User-Agent, caches responses, and throttles uncached requests to >= 1s', async () => {
    const fetchCalls: Array<{ url: string; userAgent: string | null; at: number }> =
      [];

    setGeocodingFetcherForTesting(
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        fetchCalls.push({
          url: String(input),
          userAgent: headers.get('User-Agent'),
          at: Date.now(),
        });

        if (String(input).includes('/search')) {
          return new Response(
            JSON.stringify([
              {
                lat: '12.9716',
                lon: '77.5946',
                display_name: 'MG Road, Bengaluru, Karnataka',
                address: { suburb: 'Central Ward' },
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        return new Response(
          JSON.stringify({
            lat: '12.9800',
            lon: '77.6000',
            display_name: 'Cubbon Park, Bengaluru',
            address: { neighbourhood: 'Shivajinagar' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }) as typeof fetch,
    );

    const searchRes1 = await request(app)
      .get('/api/v1/geocoding/search?q=MG+Road')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(searchRes1.status).toBe(200);
    expect(searchRes1.body.data.results).toEqual([
      {
        latitude: 12.9716,
        longitude: 77.5946,
        address: 'MG Road, Bengaluru, Karnataka',
        ward: 'Central Ward',
      },
    ]);
    expect(fetchCalls[0].userAgent).toContain('CIVIIC');

    // Identical query should be served from cache without another upstream fetch
    const searchRes2 = await request(app)
      .get('/api/v1/geocoding/search?q=mg%20road')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(searchRes2.status).toBe(200);
    expect(fetchCalls).toHaveLength(1);

    // Uncached reverse request should be throttled >= ~1000ms after the first fetch
    const reverseRes = await request(app)
      .get('/api/v1/geocoding/reverse?lat=12.98&lng=77.6')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(reverseRes.status).toBe(200);
    expect(reverseRes.body.data.location).toEqual({
      latitude: 12.98,
      longitude: 77.6,
      address: 'Cubbon Park, Bengaluru',
      ward: 'Shivajinagar',
    });
    expect(fetchCalls).toHaveLength(2);
    expect(fetchCalls[1].at - fetchCalls[0].at).toBeGreaterThanOrEqual(900);
  });

  it('returns 503 gracefully when Nominatim fails', async () => {
    setGeocodingFetcherForTesting(
      vi.fn(async () => {
        throw new Error('Network error');
      }) as typeof fetch,
    );

    const res = await request(app)
      .get('/api/v1/geocoding/search?q=Indiranagar')
      .set('Authorization', `Bearer ${citizenToken}`);

    expect(res.status).toBe(503);
    expect(res.body.message).toContain('temporarily unavailable');
  });
});
