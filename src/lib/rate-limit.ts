import { NextRequest, NextResponse } from 'next/server';
import { getClientIp } from '@/lib/auth-middleware';

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function evaluateRateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - existing.count), retryAfterSeconds: 0 };
}

export function checkRateLimit(request: NextRequest, scope: string, limit: number, windowMs: number) {
  const ip = getClientIp(request);
  const result = evaluateRateLimit(`${scope}:${ip}`, limit, windowMs);
  if (result.allowed) return null;

  return NextResponse.json(
    {
      success: false,
      error: 'Too many requests. Please wait a moment and try again.',
    },
    {
      status: 429,
      headers: { 'Retry-After': String(result.retryAfterSeconds) },
    },
  );
}

export function resetRateLimitsForTest() {
  buckets.clear();
}
