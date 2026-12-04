import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { AI_RATE_LIMIT, PREPOS_MESSAGES } from '../constants/prepos.ts';

/** Options configuring HTTP security headers. */
export interface SecurityHeadersOptions {
  isProduction?: boolean;
}

/**
 * Creates Express middleware that applies defensive HTTP security headers while
 * preserving AI Studio iframe embedding and Vite/Google Fonts compatibility.
 */
export function createSecurityHeadersMiddleware(
  options: SecurityHeadersOptions = {}
): RequestHandler {
  const isProduction = options.isProduction ?? process.env.NODE_ENV === 'production';

  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

    if (isProduction) {
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com",
          "img-src 'self' data:",
          "connect-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ')
      );
      if (req.secure) {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      }
    }

    next();
  };
}

/** Options configuring the in-memory AI route rate limiter. */
export interface RateLimiterOptions {
  windowMs?: number;
  maxRequests?: number;
  now?: () => number;
  maxBucketsBeforePrune?: number;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

/** Rate limiter middleware instance with a test-friendly `reset()` helper. */
export interface RateLimiterMiddleware {
  middleware: RequestHandler;
  reset: () => void;
}

function normalizeClientIp(rawIp: string): string {
  const trimmed = rawIp.trim();
  return trimmed.startsWith('::ffff:') ? trimmed.slice(7) : trimmed;
}

/**
 * Resolves the originating client IP behind trusted proxies (such as Cloud Run and local Nginx),
 * normalizing IPv4-mapped IPv6 addresses so each client maps consistently to one bucket.
 */
export function getRateLimitClientKey(req: Pick<Request, 'ip' | 'socket'>): string {
  const raw = req.ip || req.socket?.remoteAddress || '';
  const normalized = normalizeClientIp(raw);
  return normalized || 'unknown';
}

/**
 * Creates an in-memory fixed-window rate limiter for AI endpoints to prevent
 * accidental request storms or abuse without external infrastructure dependencies.
 */
export function createRateLimiter(options: RateLimiterOptions = {}): RateLimiterMiddleware {
  const windowMs = options.windowMs ?? AI_RATE_LIMIT.windowMs;
  const maxRequests = options.maxRequests ?? AI_RATE_LIMIT.maxRequests;
  const now = options.now ?? Date.now;
  const maxBucketsBeforePrune = options.maxBucketsBeforePrune ?? 500;
  const buckets = new Map<string, RateBucket>();

  const pruneExpired = (currentTime: number) => {
    if (buckets.size < maxBucketsBeforePrune) return;
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= currentTime) {
        buckets.delete(key);
      }
    }
  };

  const middleware: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
    const currentTime = now();
    pruneExpired(currentTime);

    const key = getRateLimitClientKey(req);
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= currentTime) {
      buckets.set(key, { count: 1, resetAt: currentTime + windowMs });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - 1)));
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - currentTime) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({ error: PREPOS_MESSAGES.rateLimitError });
      return;
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - existing.count)));
    next();
  };

  return {
    middleware,
    reset: () => buckets.clear(),
  };
}
