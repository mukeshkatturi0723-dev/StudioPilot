import type { NextFunction, Request, Response } from 'express';
import { getServerConfig } from '../config/env.ts';

interface RateBucket {
  timestamps: number[];
}

const WINDOW_MS = 60_000;
const ipBuckets = new Map<string, RateBucket>();

export function createRateLimiter() {
  return (req: Request, res: Response, next: NextFunction): void => {
    const limit = getServerConfig().rateLimitMaxPerMin;
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';

    const bucket = ipBuckets.get(ip) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < WINDOW_MS);

    if (bucket.timestamps.length >= limit) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: `Too many requests. Please wait a moment (limit: ${limit}/min).`,
      });
      return;
    }

    bucket.timestamps.push(now);
    ipBuckets.set(ip, bucket);

    if (ipBuckets.size > 1000) {
      for (const [key, entry] of ipBuckets) {
        if (entry.timestamps.every((ts) => now - ts >= WINDOW_MS)) {
          ipBuckets.delete(key);
        }
      }
    }

    next();
  };
}

const inFlightLocks = new Set<string>();

export function acquireDuplicateLock(key: string): boolean {
  if (inFlightLocks.has(key)) return false;
  inFlightLocks.add(key);
  return true;
}

export function releaseDuplicateLock(key: string): void {
  inFlightLocks.delete(key);
}
