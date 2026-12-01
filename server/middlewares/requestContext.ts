import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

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
  const rawIp = forwarded ? forwarded.split(',')[0].trim() : (req.ip ?? req.socket.remoteAddress ?? null);
  const ip = rawIp ? rawIp.replace(/^::ffff:/, '') : null;
  const userAgent = req.header('user-agent') ?? null;

  req.ctx = {
    requestId,
    ip,
    userAgent,
  };

  res.setHeader('X-Request-Id', requestId);
  next();
}
