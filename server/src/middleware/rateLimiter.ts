import rateLimit from 'express-rate-limit';

/**
 * Creates a rate limiter for authentication endpoints (login and register).
 * Limits each IP to 20 requests per 15-minute window.
 */
export function createAuthRateLimiter(maxRequests = 20) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: maxRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      status: 'error',
      message: 'Too many authentication attempts, please try again later.',
    },
  });
}
