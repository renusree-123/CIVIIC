import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

/**
 * Verifies Origin/Referer on cookie-authenticated state-changing requests
 * to mitigate Cross-Site Request Forgery (CSRF).
 */
export function verifyCookieOrigin(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const origin = req.headers.origin;
  if (origin) {
    if (origin !== env.CLIENT_ORIGIN) {
      next(new AppError('Forbidden: invalid request origin', 403));
      return;
    }
    next();
    return;
  }

  const referer = req.headers.referer;
  if (referer) {
    try {
      const refererOrigin = new URL(referer).origin;
      if (refererOrigin !== env.CLIENT_ORIGIN) {
        next(new AppError('Forbidden: invalid request referer', 403));
        return;
      }
    } catch {
      next(new AppError('Forbidden: invalid request referer', 403));
      return;
    }
  }

  next();
}
