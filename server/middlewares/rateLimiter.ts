import type { NextFunction, Request, Response } from 'express';
import { ensureRedisConnected } from '../cache/redis.ts';
import { env } from '../config/env.ts';
import { TooManyRequestsError } from '../utils/errors.ts';

export function redisRateLimiter(options?: {
  windowMs?: number;
  maxRequests?: number;
  keyPrefix?: string;
}) {
  const windowMs = options?.windowMs ?? env.RATE_LIMIT_WINDOW_MS;
  const maxRequests = options?.maxRequests ?? env.RATE_LIMIT_MAX_REQUESTS;
  const keyPrefix = options?.keyPrefix ?? 'rl:api';
  const ttlSec = Math.max(1, Math.ceil(windowMs / 1000));

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const actorKey = req.authUser?.id ?? req.ctx?.ip ?? 'unknown';
    const bucketKey = `${keyPrefix}:${actorKey}`;

    try {
      const redis = await ensureRedisConnected();
      const count = await redis.incr(bucketKey);
      if (count === 1) {
        await redis.expire(bucketKey, ttlSec);
      }
      const ttl = await redis.ttl(bucketKey);
      const remaining = Math.max(0, maxRequests - count);

      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(remaining));
      res.setHeader('X-RateLimit-Reset', String(Math.max(0, ttl)));

      if (count > maxRequests) {
        next(new TooManyRequestsError());
        return;
      }
      next();
    } catch {
      // If Redis is temporarily unavailable during local preview, do not crash traffic
      next();
    }
  };
}
