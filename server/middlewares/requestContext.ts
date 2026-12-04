import crypto from 'node:crypto';
import { isIP } from 'node:net';
import type { NextFunction, Request, Response } from 'express';

function normalizeClientIp(rawIp: string | null | undefined): string | null {
  if (!rawIp) return null;
  let candidate = rawIp.trim();
  if (!candidate) return null;

  if (candidate.startsWith('::ffff:')) {
    candidate = candidate.slice('::ffff:'.length);
  }

  // Handle IPv4 with port (e.g., "203.0.113.10:54321")
  if (candidate.includes('.') && candidate.includes(':')) {
    const lastColon = candidate.lastIndexOf(':');
    const maybeIp = candidate.slice(0, lastColon);
    if (isIP(maybeIp) === 4) {
      candidate = maybeIp;
    }
  }

  // Handle bracketed IPv6 with port (e.g., "[2001:db8::1]:54321")
  if (candidate.startsWith('[')) {
    const closeBracket = candidate.indexOf(']');
    if (closeBracket > 1) {
      candidate = candidate.slice(1, closeBracket);
    }
  }

  return isIP(candidate) !== 0 ? candidate : null;
}

export function requestContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const incomingId = req.header('x-request-id');
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const requestId = incomingId && uuidRegex.test(incomingId) ? incomingId : crypto.randomUUID();

  const forwarded = req.header('x-forwarded-for');
  const rawIp = forwarded
    ? forwarded.split(',')[0].trim()
    : (req.ip ?? req.socket?.remoteAddress ?? null);
  const ip = normalizeClientIp(rawIp);
  const userAgent = req.header('user-agent') ?? null;

  req.ctx = {
    requestId,
    ip,
    userAgent,
  };

  res.setHeader('X-Request-Id', requestId);
  next();
}
