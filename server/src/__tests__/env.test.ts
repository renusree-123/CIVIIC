import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import {
  env,
  INSECURE_DEV_JWT_SECRETS,
  validateEnv,
} from '../config/env.js';
import { errorHandler } from '../middleware/errorHandler.js';

describe('validateEnv', () => {
  it('rejects missing NODE_ENV', () => {
    expect(() =>
      validateEnv({
        JWT_SECRET: 'valid-signing-secret-with-32-plus-characters',
      }),
    ).toThrow('NODE_ENV');
  });

  it('rejects missing JWT_SECRET', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
      }),
    ).toThrow('JWT_SECRET');
  });

  it('rejects JWT_SECRET shorter than 32 characters', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'short-secret',
      }),
    ).toThrow('JWT_SECRET must be at least 32 characters');
  });

  it('rejects known development/placeholder secrets in production without exposing the secret', () => {
    for (const devSecret of INSECURE_DEV_JWT_SECRETS) {
      let caughtError: Error | undefined;
      try {
        validateEnv({
          NODE_ENV: 'production',
          JWT_SECRET: devSecret,
        });
      } catch (err) {
        caughtError = err as Error;
      }

      expect(caughtError).toBeDefined();
      expect(caughtError?.message).toContain(
        'Known development or placeholder JWT_SECRET cannot be used in production',
      );
      expect(caughtError?.message).not.toContain(devSecret);
    }
  });

  it('accepts valid development configuration with defaults for optional fields', () => {
    const result = validateEnv({
      NODE_ENV: 'development',
      JWT_SECRET: 'local-dev-only-jwt-secret-not-for-production-use',
    });

    expect(result).toEqual({
      NODE_ENV: 'development',
      PORT: 5000,
      CLIENT_ORIGIN: 'http://localhost:5173',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/civiic',
      JWT_SECRET: 'local-dev-only-jwt-secret-not-for-production-use',
    });
  });

  it('accepts valid production configuration', () => {
    const prodSecret = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0';
    const result = validateEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      CLIENT_ORIGIN: 'https://civiic.example.org',
      MONGODB_URI: 'mongodb+srv://cluster0.example.mongodb.net/civiic',
      JWT_SECRET: prodSecret,
    });

    expect(result).toEqual({
      NODE_ENV: 'production',
      PORT: 8080,
      CLIENT_ORIGIN: 'https://civiic.example.org',
      MONGODB_URI: 'mongodb+srv://cluster0.example.mongodb.net/civiic',
      JWT_SECRET: prodSecret,
    });
  });

  it('throws on invalid PORT, CLIENT_ORIGIN, or MONGODB_URI', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        PORT: 'not-a-number',
        CLIENT_ORIGIN: 'not-a-url',
        MONGODB_URI: 'http://not-mongo',
        JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0',
      }),
    ).toThrow('Invalid environment configuration');
  });
});

describe('errorHandler in production', () => {
  it('does not expose stack traces or internal error messages in production', () => {
    const originalNodeEnv = env.NODE_ENV;
    (env as { NODE_ENV: 'development' | 'test' | 'production' }).NODE_ENV =
      'production';

    const consoleSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    try {
      const json = vi.fn();
      const status = vi.fn(() => ({ json }));
      const res = { status } as unknown as Response;

      errorHandler(
        new Error('Sensitive database connection detail'),
        {} as Request,
        res,
        vi.fn(),
      );

      expect(status).toHaveBeenCalledWith(500);
      expect(json).toHaveBeenCalledWith({
        status: 'error',
        message: 'Internal server error',
      });
      const payload = json.mock.calls[0]?.[0] as Record<string, unknown>;
      expect(payload.stack).toBeUndefined();
    } finally {
      consoleSpy.mockRestore();
      (env as { NODE_ENV: 'development' | 'test' | 'production' }).NODE_ENV =
        originalNodeEnv;
    }
  });
});
