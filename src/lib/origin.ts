import type { NextRequest } from 'next/server';

export function isAllowedOrigin(request: NextRequest, requireOrigin = false): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return !requireOrigin;

  const allowed = [
    request.nextUrl?.origin || new URL(request.url).origin,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '',
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
  ]
    .filter(Boolean)
    .map(u => u!.replace(/\/+$/, ''));

  return allowed.includes(origin.replace(/\/+$/, ''));
}
