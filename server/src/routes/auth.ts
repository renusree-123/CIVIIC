import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { verifyCookieOrigin } from '../middleware/csrf.js';
import { AppError } from '../middleware/errorHandler.js';
import { createAuthRateLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import { RefreshSession, User, type UserRole } from '../models/index.js';
import {
  type ChangePasswordInput,
  changePasswordSchema,
  type LoginInput,
  loginSchema,
  type RegisterInput,
  registerSchema,
  type UpdateProfileInput,
  updateProfileSchema,
} from '../schemas/authSchemas.js';
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  hashPassword,
  hashRefreshToken,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_MAX_AGE_MS,
  revokeToken,
  sanitizeUser,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyPassword,
  verifyRefreshToken,
} from '../utils/auth.js';

async function issueSessionTokens(
  userId: string,
  role: UserRole,
): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = signAccessToken(userId, role);
  const refreshToken = signRefreshToken(userId, role);

  await RefreshSession.create({
    userId,
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_MS),
  });

  return { accessToken, refreshToken };
}

/**
 * Creates the /api/v1/auth router.
 */
export function createAuthRouter(): Router {
  const router = Router();
  const authLimiter = createAuthRateLimiter();

  /**
   * POST /api/v1/auth/register
   * Public registration: always creates a citizen account.
   */
  router.post(
    '/register',
    authLimiter,
    validateBody(registerSchema),
    async (req, res, next) => {
      try {
        const { name, email, password, phone } = req.body as RegisterInput;

        const existingUser = await User.exists({ email });
        if (existingUser) {
          next(new AppError('Email is already registered', 409));
          return;
        }

        const passwordHash = await hashPassword(password);

        // Always enforce 'citizen' role on public registration
        const user = await User.create({
          name,
          email,
          passwordHash,
          role: 'citizen',
          ...(phone !== undefined && { phone }),
        });

        const { accessToken, refreshToken } = await issueSessionTokens(
          String(user._id),
          user.role,
        );

        res.cookie(
          REFRESH_COOKIE_NAME,
          refreshToken,
          getRefreshCookieOptions(),
        );

        res.status(201).json({
          status: 'ok',
          data: {
            user: sanitizeUser(user),
            accessToken,
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * POST /api/v1/auth/login
   * Authenticates a user by email and password, sets an HttpOnly refresh cookie,
   * and returns a 15m JWT access token.
   */
  router.post(
    '/login',
    authLimiter,
    validateBody(loginSchema),
    async (req, res, next) => {
      try {
        const { email, password } = req.body as LoginInput;

        const user = await User.findOne({ email }).select('+passwordHash');
        if (!user || !user.isActive) {
          next(new AppError('Invalid email or password', 401));
          return;
        }

        const isPasswordValid = await verifyPassword(
          password,
          user.passwordHash,
        );
        if (!isPasswordValid) {
          next(new AppError('Invalid email or password', 401));
          return;
        }

        const { accessToken, refreshToken } = await issueSessionTokens(
          String(user._id),
          user.role,
        );

        res.cookie(
          REFRESH_COOKIE_NAME,
          refreshToken,
          getRefreshCookieOptions(),
        );

        res.status(200).json({
          status: 'ok',
          data: {
            user: sanitizeUser(user),
            accessToken,
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * POST /api/v1/auth/refresh
   * Validates the HttpOnly refresh cookie, rotates the refresh session in MongoDB,
   * and issues a fresh 15m access token.
   */
  router.post('/refresh', verifyCookieOrigin, async (req, res, next) => {
    try {
      const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME] as
        | string
        | undefined;
      if (!incomingToken) {
        next(new AppError('Refresh token missing', 401));
        return;
      }

      let decoded;
      try {
        decoded = verifyRefreshToken(incomingToken);
      } catch {
        res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
        next(new AppError('Invalid or expired refresh token', 401));
        return;
      }

      const tokenHash = hashRefreshToken(incomingToken);
      const session = await RefreshSession.findOne({ tokenHash });

      if (!session) {
        res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
        next(new AppError('Refresh session not found', 401));
        return;
      }

      if (session.revokedAt !== null) {
        // Reuse of a rotated/revoked token: revoke all active sessions for this user
        await RefreshSession.updateMany(
          { userId: session.userId, revokedAt: null },
          { $set: { revokedAt: new Date() } },
        );
        res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
        next(new AppError('Refresh session has been revoked', 401));
        return;
      }

      if (session.expiresAt <= new Date()) {
        res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
        next(new AppError('Refresh session has expired', 401));
        return;
      }

      const user = await User.findById(decoded.sub);
      if (!user || !user.isActive) {
        await RefreshSession.updateOne(
          { _id: session._id },
          { $set: { revokedAt: new Date() } },
        );
        res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
        next(new AppError('User account is unavailable', 401));
        return;
      }

      // Atomically mark the old refresh session as revoked before issuing a rotated one
      const rotated = await RefreshSession.findOneAndUpdate(
        { _id: session._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );

      if (!rotated) {
        res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
        next(new AppError('Refresh session already used', 401));
        return;
      }

      const { accessToken, refreshToken } = await issueSessionTokens(
        String(user._id),
        user.role,
      );

      res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

      res.status(200).json({
        status: 'ok',
        data: {
          user: sanitizeUser(user),
          accessToken,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/v1/auth/me
   * Returns the authenticated user's profile.
   */
  router.get('/me', authenticate, (req, res) => {
    res.status(200).json({
      status: 'ok',
      data: {
        user: req.user,
      },
    });
  });

  /**
   * PATCH /api/v1/auth/me
   * Allows any authenticated user to update their own name and phone number.
   */
  router.patch(
    '/me',
    authenticate,
    verifyCookieOrigin,
    validateBody(updateProfileSchema),
    async (req, res, next) => {
      try {
        const { name, phone } = req.body as UpdateProfileInput;

        const setFields: Record<string, unknown> = {};
        const unsetFields: Record<string, 1> = {};

        if (name !== undefined) {
          setFields.name = name;
        }

        if (phone !== undefined) {
          if (phone === null || phone === '') {
            unsetFields.phone = 1;
          } else {
            setFields.phone = phone;
          }
        }

        const updateQuery: {
          $set?: Record<string, unknown>;
          $unset?: Record<string, 1>;
        } = {};
        if (Object.keys(setFields).length > 0) {
          updateQuery.$set = setFields;
        }
        if (Object.keys(unsetFields).length > 0) {
          updateQuery.$unset = unsetFields;
        }

        const updatedUser = await User.findOneAndUpdate(
          { _id: req.user!.id, isActive: true },
          updateQuery,
          { new: true, runValidators: true },
        );

        if (!updatedUser) {
          next(new AppError('User account is unavailable', 401));
          return;
        }

        res.status(200).json({
          status: 'ok',
          data: {
            user: sanitizeUser(updatedUser),
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * PATCH /api/v1/auth/password
   * Verifies current password, updates passwordHash atomically, revokes all prior
   * refresh sessions, and rotates the current session when a refresh cookie is present.
   */
  router.patch(
    '/password',
    authenticate,
    verifyCookieOrigin,
    validateBody(changePasswordSchema),
    async (req, res, next) => {
      try {
        const { currentPassword, newPassword } =
          req.body as ChangePasswordInput;

        const user = await User.findById(req.user!.id).select('+passwordHash');
        if (!user || !user.isActive) {
          next(new AppError('User account is unavailable', 401));
          return;
        }

        const isCurrentValid = await verifyPassword(
          currentPassword,
          user.passwordHash,
        );
        if (!isCurrentValid) {
          next(new AppError('Current password is incorrect', 400));
          return;
        }

        const isSamePassword = await verifyPassword(
          newPassword,
          user.passwordHash,
        );
        if (isSamePassword) {
          next(
            new AppError(
              'New password must be different from your current password',
              400,
            ),
          );
          return;
        }

        const newPasswordHash = await hashPassword(newPassword);

        // Atomic conditional update prevents concurrent password changes from silently overwriting
        const updatedUser = await User.findOneAndUpdate(
          {
            _id: user._id,
            passwordHash: user.passwordHash,
            isActive: true,
          },
          { $set: { passwordHash: newPasswordHash } },
          { new: true },
        );

        if (!updatedUser) {
          next(
            new AppError(
              'Password was modified concurrently. Please try again.',
              409,
            ),
          );
          return;
        }

        // Revoke all active refresh sessions for this user across all devices
        await RefreshSession.updateMany(
          { userId: updatedUser._id, revokedAt: null },
          { $set: { revokedAt: new Date() } },
        );

        const incomingRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as
          | string
          | undefined;

        let rotatedAccessToken: string | undefined;
        if (incomingRefreshToken) {
          try {
            const decoded = verifyRefreshToken(incomingRefreshToken);
            if (decoded.sub === String(updatedUser._id)) {
              const rotated = await issueSessionTokens(
                String(updatedUser._id),
                updatedUser.role,
              );
              rotatedAccessToken = rotated.accessToken;
              res.cookie(
                REFRESH_COOKIE_NAME,
                rotated.refreshToken,
                getRefreshCookieOptions(),
              );
            } else {
              res.clearCookie(
                REFRESH_COOKIE_NAME,
                getClearRefreshCookieOptions(),
              );
            }
          } catch {
            res.clearCookie(
              REFRESH_COOKIE_NAME,
              getClearRefreshCookieOptions(),
            );
          }
        }

        res.status(200).json({
          status: 'ok',
          message: 'Password updated successfully',
          data: {
            ...(rotatedAccessToken ? { accessToken: rotatedAccessToken } : {}),
          },
        });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * POST /api/v1/auth/logout
   * Revokes the current access token and/or refresh session and clears the refresh cookie.
   */
  router.post('/logout', verifyCookieOrigin, async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      const bearerToken =
        authHeader && authHeader.startsWith('Bearer ')
          ? authHeader.slice('Bearer '.length).trim()
          : undefined;
      const refreshCookie = req.cookies?.[REFRESH_COOKIE_NAME] as
        | string
        | undefined;

      if (!bearerToken && !refreshCookie) {
        next(new AppError('Authentication required', 401));
        return;
      }

      if (bearerToken) {
        try {
          const decoded = verifyAccessToken(bearerToken);
          revokeToken(decoded.jti, decoded.exp);
        } catch {
          // Even if the access token expired, continue revoking the refresh session
        }
      }

      if (refreshCookie) {
        await RefreshSession.updateOne(
          { tokenHash: hashRefreshToken(refreshCookie), revokedAt: null },
          { $set: { revokedAt: new Date() } },
        );
      }

      res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());

      res.status(200).json({
        status: 'ok',
        message: 'Logged out successfully',
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
