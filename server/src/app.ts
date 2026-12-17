import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAdminRouter } from './routes/admin.js';
import { createAuthRouter } from './routes/auth.js';
import { createGeocodingRouter } from './routes/geocoding.js';
import { healthRouter } from './routes/health.js';
import { createIssuesRouter } from './routes/issues.js';
import { createNotificationsRouter } from './routes/notifications.js';
import { DEFAULT_UPLOADS_DIR } from './services/storage.js';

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

  // Static uploaded media
  app.use('/uploads', express.static(DEFAULT_UPLOADS_DIR));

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
