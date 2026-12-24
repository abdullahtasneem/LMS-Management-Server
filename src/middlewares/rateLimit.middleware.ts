/**
 * Lightweight In-Memory Sliding-Window Rate Limiter
 * Protects public /verify/* and biometric/ADMS webhook endpoints against abuse.
 */

import { Request, Response, NextFunction } from 'express';

export function createRateLimiter({
  windowMs = 60 * 1000,
  max = 60,
  keyPrefix = 'rl',
}: {
  windowMs?: number;
  max?: number;
  keyPrefix?: string;
} = {}) {
  const hits = new Map<string, { count: number; start: number }>();

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of hits.entries()) {
      if (now - entry.start > windowMs) hits.delete(k);
    }
  }, 5 * 60 * 1000);
  if (typeof timer.unref === 'function') timer.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    if (process.env.NODE_ENV === 'test') return next();
    const ip =
      req.ip ||
      req.headers['x-forwarded-for'] ||
      req.connection?.remoteAddress ||
      'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || now - entry.start > windowMs) {
      entry = { count: 1, start: now };
      hits.set(key, entry);
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({
        success: false,
        message:
          'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন। (Too many requests)',
      });
    }
    return next();
  };
}
