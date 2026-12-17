import { env } from '../config/env.js';

export interface GeocodingLocationResult {
  latitude: number;
  longitude: number;
  address: string;
  ward?: string;
}

interface NominatimAddress {
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city_district?: string;
  district?: string;
  town?: string;
  village?: string;
  city?: string;
  county?: string;
}

interface NominatimSearchItem {
  lat?: string;
  lon?: string;
  display_name?: string;
  address?: NominatimAddress;
}

type FetchLike = typeof fetch;

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 500;
const MIN_REQUEST_INTERVAL_MS = 1000; // Nominatim public usage policy: max 1 req/sec

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const geocodingCache = new Map<string, CacheEntry<unknown>>();
let lastOutgoingRequestAt = 0;
let rateLimitQueue: Promise<void> = Promise.resolve();
let overrideFetcher: FetchLike | null = null;

export function setGeocodingFetcherForTesting(fetcher: FetchLike | null): void {
  overrideFetcher = fetcher;
}

export function resetGeocodingStateForTesting(): void {
  geocodingCache.clear();
  lastOutgoingRequestAt = 0;
  rateLimitQueue = Promise.resolve();
}

function getCached<T>(key: string): T | null {
  const entry = geocodingCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    geocodingCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T): void {
  if (geocodingCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = geocodingCache.keys().next().value;
    if (firstKey !== undefined) {
      geocodingCache.delete(firstKey);
    }
  }
  geocodingCache.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function extractWard(address?: NominatimAddress): string | undefined {
  if (!address) return undefined;
  return (
    address.suburb ||
    address.neighbourhood ||
    address.quarter ||
    address.city_district ||
    address.district ||
    address.town ||
    address.village ||
    address.city ||
    address.county
  );
}

/**
 * Serializes outgoing Nominatim requests to enforce at most 1 request/second
 * across the entire application.
 */
async function scheduleRateLimited<T>(fn: () => Promise<T>): Promise<T> {
  const previous = rateLimitQueue;
  let release!: () => void;
  rateLimitQueue = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previous;

  try {
    const now = Date.now();
    const waitMs = Math.max(0, lastOutgoingRequestAt + MIN_REQUEST_INTERVAL_MS - now);
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    lastOutgoingRequestAt = Date.now();
    return await fn();
  } finally {
    release();
  }
}

const DEFAULT_GEOCODING_BASE_URL = 'https://nominatim.openstreetmap.org';
const DEFAULT_GEOCODING_USER_AGENT = 'CIVIIC/1.0 (civic-issue-reporting)';

async function fetchNominatimJson<T>(url: string): Promise<T> {
  const activeFetch = overrideFetcher ?? fetch;
  const response = await activeFetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': env.GEOCODING_USER_AGENT ?? DEFAULT_GEOCODING_USER_AGENT,
      'Accept-Language': 'en',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Geocoding provider responded with HTTP ${response.status}`);
  }

  return (await response.json()) as T;
}

/**
 * Searches addresses via Nominatim (explicit user-submitted queries only).
 */
export async function searchLocations(
  query: string,
  limit = 5,
): Promise<GeocodingLocationResult[]> {
  const normalizedQuery = query.trim().toLowerCase();
  const cacheKey = `search:${limit}:${normalizedQuery}`;
  const cached = getCached<GeocodingLocationResult[]>(cacheKey);
  if (cached) {
    return cached;
  }

  const baseUrl = (env.GEOCODING_BASE_URL ?? DEFAULT_GEOCODING_BASE_URL).replace(
    /\/+$/,
    '',
  );
  const params = new URLSearchParams({
    q: query.trim(),
    format: 'jsonv2',
    addressdetails: '1',
    limit: String(limit),
  });

  const rawItems = await scheduleRateLimited(() =>
    fetchNominatimJson<NominatimSearchItem[]>(`${baseUrl}/search?${params}`),
  );

  const results: GeocodingLocationResult[] = [];
  if (Array.isArray(rawItems)) {
    for (const item of rawItems) {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180 ||
        !item.display_name
      ) {
        continue;
      }
      const ward = extractWard(item.address);
      results.push({
        latitude: lat,
        longitude: lng,
        address: item.display_name,
        ...(ward ? { ward } : {}),
      });
    }
  }

  setCached(cacheKey, results);
  return results;
}

/**
 * Reverse geocodes coordinates via Nominatim.
 */
export async function reverseGeocodeLocation(
  latitude: number,
  longitude: number,
): Promise<GeocodingLocationResult | null> {
  const cacheKey = `reverse:${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  const cached = getCached<GeocodingLocationResult | null>(cacheKey);
  if (cached !== null) {
    return cached;
  }
  if (geocodingCache.has(cacheKey)) {
    return null;
  }

  const baseUrl = (env.GEOCODING_BASE_URL ?? DEFAULT_GEOCODING_BASE_URL).replace(
    /\/+$/,
    '',
  );
  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    format: 'jsonv2',
    addressdetails: '1',
  });

  const raw = await scheduleRateLimited(() =>
    fetchNominatimJson<NominatimSearchItem>(`${baseUrl}/reverse?${params}`),
  );

  if (!raw || !raw.display_name) {
    setCached(cacheKey, null);
    return null;
  }

  const ward = extractWard(raw.address);
  const result: GeocodingLocationResult = {
    latitude,
    longitude,
    address: raw.display_name,
    ...(ward ? { ward } : {}),
  };

  setCached(cacheKey, result);
  return result;
}
