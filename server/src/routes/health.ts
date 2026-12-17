import { Router } from 'express';
import { getDatabaseStatus } from '../config/database.js';
import { env } from '../config/env.js';

export const healthRouter = Router();

/**
 * GET /api/v1/health
 * General health and database connectivity check for the CIVIIC API server.
 */
healthRouter.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'civiic-api',
    environment: env.NODE_ENV,
    database: getDatabaseStatus(),
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/v1/health/live
 * Liveness probe: confirms the Express process is responsive.
 */
healthRouter.get('/live', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'civiic-api',
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/v1/health/ready
 * Readiness probe: returns 200 only when MongoDB is connected, otherwise 503.
 */
healthRouter.get('/ready', (_req, res) => {
  const database = getDatabaseStatus();
  const isReady = database === 'connected';

  res.status(isReady ? 200 : 503).json({
    status: isReady ? 'ok' : 'error',
    service: 'civiic-api',
    database,
    timestamp: new Date().toISOString(),
  });
});
