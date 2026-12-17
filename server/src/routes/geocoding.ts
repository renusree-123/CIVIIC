import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  reverseGeocodeLocation,
  searchLocations,
} from '../services/geocodingService.js';

const searchQuerySchema = z.object({
  q: z
    .string({ error: 'Search query is required' })
    .trim()
    .min(2, 'Search query must be at least 2 characters')
    .max(200, 'Search query cannot exceed 200 characters'),
});

const reverseQuerySchema = z.object({
  lat: z.coerce
    .number({ error: 'Latitude must be a valid number' })
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90'),
  lng: z.coerce
    .number({ error: 'Longitude must be a valid number' })
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180'),
});

/**
 * Creates the /api/v1/geocoding router.
 * Proxies Nominatim requests to enforce application-wide 1 req/sec rate limiting,
 * caching, and an identifiable User-Agent header.
 */
export function createGeocodingRouter(): Router {
  const router = Router();

  router.get('/search', authenticate, async (req, res, next) => {
    try {
      const parsed = searchQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => issue.message)
          .join('; ');
        next(new AppError(`Validation error: ${details}`, 400));
        return;
      }

      try {
        const results = await searchLocations(parsed.data.q);
        res.status(200).json({
          status: 'ok',
          data: { results },
        });
      } catch {
        next(
          new AppError(
            'Geocoding service is temporarily unavailable. Please enter the address manually.',
            503,
          ),
        );
      }
    } catch (err) {
      next(err);
    }
  });

  router.get('/reverse', authenticate, async (req, res, next) => {
    try {
      const parsed = reverseQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => issue.message)
          .join('; ');
        next(new AppError(`Validation error: ${details}`, 400));
        return;
      }

      try {
        const location = await reverseGeocodeLocation(
          parsed.data.lat,
          parsed.data.lng,
        );
        res.status(200).json({
          status: 'ok',
          data: { location },
        });
      } catch {
        next(
          new AppError(
            'Reverse geocoding is temporarily unavailable. Please enter the address manually.',
            503,
          ),
        );
      }
    } catch (err) {
      next(err);
    }
  });

  return router;
}
