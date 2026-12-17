import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import * as helmetNs from 'helmet';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { MediaFile } from './models/MediaFile.js';
import { createAdminRouter } from './routes/admin.js';
import { createAuthRouter } from './routes/auth.js';
import { createGeocodingRouter } from './routes/geocoding.js';
import { healthRouter } from './routes/health.js';
import { createIssuesRouter } from './routes/issues.js';
import { createNotificationsRouter } from './routes/notifications.js';
import {
  DEFAULT_UPLOADS_DIR,
  isMongoStorageEnabled,
} from './services/storage.js';

const helmet =
  typeof helmetNs.default === 'function'
    ? helmetNs.default
    : (helmetNs as unknown as typeof helmetNs.default);

/**
 * Creates and configures the Express application instance.
 */
export function createApp(): Express {
  const app = express();

  if (env.NODE_ENV === 'production') {
    // Trust first reverse-proxy hop (e.g. Render/Nginx) for accurate rate-limit IPs
    app.set('trust proxy', 1);
  }

  // Safe request logging without headers, cookies, tokens, or request bodies
  if (env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      const startedAt = Date.now();
      res.on('finish', () => {
        const durationMs = Date.now() - startedAt;
        console.log(
          `${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${durationMs}ms`,
        );
      });
      next();
    });
  }

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Cross-Origin Resource Sharing
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );

  // JSON request body & cookie parsing
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Ensure MongoDB connection is established on serverless cold starts
  if (process.env.VERCEL === '1' && env.NODE_ENV !== 'test') {
    app.use(async (req, _res, next) => {
      if (req.path === '/api/v1/health/live') {
        next();
        return;
      }
      try {
        await connectDatabase();
        next();
      } catch (err) {
        next(err);
      }
    });
  }

  // Static uploaded media (MongoDB-backed on serverless, local disk otherwise)
  if (isMongoStorageEnabled) {
    app.get('/uploads/:key', async (req, res, next) => {
      try {
        const safeKey = path.basename(req.params.key);
        const media = await MediaFile.findOne({ key: safeKey }).select(
          'mimeType data',
        );
        if (!media) {
          res.status(404).json({ status: 'error', message: 'File not found' });
          return;
        }
        res.setHeader('Content-Type', media.mimeType);
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.send(Buffer.from(media.data));
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.use('/uploads', express.static(DEFAULT_UPLOADS_DIR));
  }

  // API v1 routes
  app.use('/api/v1/health', healthRouter);
  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1/geocoding', createGeocodingRouter());
  app.use('/api/v1/issues', createIssuesRouter());
  app.use('/api/v1/notifications', createNotificationsRouter());
  app.use('/api/v1/admin', createAdminRouter());

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

let cachedApp: Express | undefined;

/**
 * Default serverless handler export for Vercel when `dist/app.js` is loaded
 * directly as the Express entrypoint.
 */
export default function handler(
  req: IncomingMessage,
  res: ServerResponse,
): void {
  cachedApp ??= createApp();
  cachedApp(
    req as Parameters<Express>[0],
    res as Parameters<Express>[1],
  );
}
