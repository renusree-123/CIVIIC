import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { CookieOptions } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { UserRole } from '../models/index.js';

export const SALT_ROUNDS = 12;
export const ACCESS_TOKEN_EXPIRY = '15m';
export const REFRESH_TOKEN_EXPIRY = '7d';
export const REFRESH_TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const REFRESH_COOKIE_NAME = 'civiic_refresh';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  jti: string;
  iat?: number;
  exp?: number;
}

export interface RefreshTokenPayload {
  sub: string;
  role: UserRole;
  jti: string;
  tokenType: 'refresh';
  iat?: number;
  exp?: number;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  departmentId: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * In-memory revocation list keyed by access-token JWT ID (`jti`) -> expiration epoch (seconds).
 * Refresh sessions are persisted in MongoDB via RefreshSession.
 */
const revokedTokens = new Map<string, number>();

function pruneExpiredRevocations(): void {
  const nowSeconds = Math.floor(Date.now() / 1000);
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= nowSeconds) {
      revokedTokens.delete(jti);
    }
  }
}

export function revokeToken(jti: string, exp?: number): void {
  pruneExpiredRevocations();
  const fallbackExp = Math.floor(Date.now() / 1000) + 15 * 60;
  revokedTokens.set(jti, exp ?? fallbackExp);
}

export function isTokenRevoked(jti: string): boolean {
  pruneExpiredRevocations();
  return revokedTokens.has(jti);
}

export function clearRevokedTokens(): void {
  revokedTokens.clear();
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function signAccessToken(userId: string, role: UserRole): string {
  const jti = crypto.randomUUID();
  return jwt.sign({ sub: userId, role }, env.JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRY,
    jwtid: jti,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET) as AccessTokenPayload;

  if (!decoded.sub || !decoded.role || !decoded.jti) {
    throw new Error('Malformed token payload');
  }

  if (isTokenRevoked(decoded.jti)) {
    throw new Error('Token has been revoked');
  }

  return decoded;
}

function getRefreshSigningKey(): string {
  return crypto
    .createHmac('sha256', env.JWT_SECRET)
    .update('civiic-refresh-token-key')
    .digest('hex');
}

export function signRefreshToken(userId: string, role: UserRole): string {
  const jti = crypto.randomUUID();
  return jwt.sign(
    { sub: userId, role, tokenType: 'refresh' },
    getRefreshSigningKey(),
    {
      expiresIn: REFRESH_TOKEN_EXPIRY,
      jwtid: jti,
    },
  );
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(
    token,
    getRefreshSigningKey(),
  ) as RefreshTokenPayload;

  if (
    !decoded.sub ||
    !decoded.role ||
    !decoded.jti ||
    decoded.tokenType !== 'refresh'
  ) {
    throw new Error('Malformed refresh token payload');
  }

  return decoded;
}

export function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function getClearRefreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  };
}

export function getRefreshCookieOptions(): CookieOptions {
  return {
    ...getClearRefreshCookieOptions(),
    maxAge: REFRESH_TOKEN_MAX_AGE_MS,
  };
}

/**
 * Maps a Mongoose User document (or lean object) to a safe public user object.
 * Never includes `passwordHash` or internal version keys.
 */
export function sanitizeUser(user: {
  _id: unknown;
  name: string;
  email: string;
  role: UserRole;
  departmentId?: unknown;
  phone?: string | null;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}): PublicUser {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    departmentId: user.departmentId ? String(user.departmentId) : null,
    phone: user.phone ?? null,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
