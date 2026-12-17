import type { NextFunction, Request, Response } from 'express';
import { User, type UserRole } from '../models/index.js';
import {
  type PublicUser,
  sanitizeUser,
  verifyAccessToken,
} from '../utils/auth.js';
import { AppError } from './errorHandler.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: PublicUser;
      tokenJti?: string;
      tokenExp?: number;
    }
  }
}

/**
 * Extracts and verifies the Bearer JWT access token, then loads the user.
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new AppError('Authentication required', 401));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError('Authentication required', 401));
      return;
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      next(new AppError('Invalid or expired access token', 401));
      return;
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      next(new AppError('User account is unavailable', 401));
      return;
    }

    req.user = sanitizeUser(user);
    req.tokenJti = decoded.jti;
    req.tokenExp = decoded.exp;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Restricts route access to users with one of the specified CIVIIC roles.
 */
export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('Forbidden: insufficient permissions', 403));
      return;
    }

    next();
  };
}
