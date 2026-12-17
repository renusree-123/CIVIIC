import { apiRequest } from './api';

export interface GeocodedLocation {
  latitude: number;
  longitude: number;
  address: string;
  ward?: string;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const MIN_REQUEST_INTERVAL_MS = 1000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const clientCache = new Map<string, CacheEntry<unknown>>();
let lastRequestAt = 0;

export function resetClientGeocodingStateForTesting(): void {
  clientCache.clear();
  lastRequestAt = 0;
}

function getCached<T>(key: string): T | null {
  const entry = clientCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    clientCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T): void {
  clientCache.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

async function waitForThrottleSlot(): Promise<void> {
  const now = Date.now();
  const waitMs = Math.max(0, lastRequestAt + MIN_REQUEST_INTERVAL_MS - now);
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastRequestAt = Date.now();
}

export async function searchLocationsRequest(
  query: string,
): Promise<GeocodedLocation[]> {
  const trimmed = query.trim();
  const cacheKey = `search:${trimmed.toLowerCase()}`;
  const cached = getCached<GeocodedLocation[]>(cacheKey);
  if (cached) {
    return cached;
  }

  await waitForThrottleSlot();
  const params = new URLSearchParams({ q: trimmed });
  const data = await apiRequest<{ results: GeocodedLocation[] }>(
    `/geocoding/search?${params.toString()}`,
    { method: 'GET' },
  );
  const results = data.results ?? [];
  setCached(cacheKey, results);
  return results;
}

export async function reverseGeocodeRequest(
  latitude: number,
  longitude: number,
): Promise<GeocodedLocation | null> {
  const cacheKey = `reverse:${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  if (clientCache.has(cacheKey)) {
    const cached = getCached<GeocodedLocation | null>(cacheKey);
    if (cached !== null || clientCache.get(cacheKey)!.expiresAt > Date.now()) {
      return cached;
    }
  }

  await waitForThrottleSlot();
  const params = new URLSearchParams({
    lat: String(latitude),
    lng: String(longitude),
  });
  const data = await apiRequest<{ location: GeocodedLocation | null }>(
    `/geocoding/reverse?${params.toString()}`,
    { method: 'GET' },
  );
  const location = data.location ?? null;
  setCached(cacheKey, location);
  return location;
}
