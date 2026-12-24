import type { NextRequest } from 'next/server';

function addWwwVariants(urlStr: string | undefined, target: Set<string>) {
  if (!urlStr) return;
  try {
    const u = new URL(urlStr);
    const clean = `${u.protocol}//${u.host}`;
    target.add(clean);
    if (u.hostname.startsWith('www.')) {
      target.add(`${u.protocol}//${u.host.slice(4)}`);
    } else if (u.hostname.includes('.') && !u.hostname.startsWith('localhost')) {
      target.add(`${u.protocol}//www.${u.host}`);
    }
  } catch {
    /* Ignore invalid URL */
  }
}

export function isAllowedOrigin(request: NextRequest, requireOrigin = false): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return !requireOrigin;

  const allowed = new Set<string>();
  addWwwVariants(request.nextUrl?.origin || new URL(request.url).origin, allowed);
  addWwwVariants(process.env.NEXT_PUBLIC_APP_URL, allowed);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    addWwwVariants(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`, allowed);
  }
  if (process.env.VERCEL_URL) {
    addWwwVariants(`https://${process.env.VERCEL_URL}`, allowed);
  }

  const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (forwardedHost) {
    const host = forwardedHost.split(',')[0].trim();
    const proto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim() || 'https';
    addWwwVariants(`${proto}://${host}`, allowed);
    addWwwVariants(`https://${host}`, allowed);
  }

  return allowed.has(origin.replace(/\/+$/, ''));
}
