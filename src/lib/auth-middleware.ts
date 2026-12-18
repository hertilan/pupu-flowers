import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, JWTPayload } from '@/lib/jwt';
import { prisma } from '@/lib/prisma';

/**
 * Validates Bearer token + live DB session + active/unlocked user.
 */
export async function requireAuth(
  request: NextRequest,
  allowedRoles?: string[],
): Promise<
  | { payload: JWTPayload; error?: never }
  | { payload?: never; error: NextResponse }
> {
  const authHeader = request.headers.get('Authorization');
  const cookieToken = request.cookies.get('pupu_session')?.value;

  if (!cookieToken && (!authHeader || !authHeader.startsWith('Bearer '))) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 },
      ),
    };
  }

  if (cookieToken && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.headers.get('origin');
    const allowed = [new URL(request.url).origin, process.env.NEXT_PUBLIC_APP_URL].filter(Boolean);
    if (!origin || !allowed.includes(origin)) return { error: NextResponse.json({ error: 'Invalid request origin' }, { status: 403 }) };
  }
  const token = cookieToken || authHeader!.slice(7);
  const payload = verifyToken(token);

  if (!payload) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Invalid or expired token' },
        { status: 401 },
      ),
    };
  }

  const session = await prisma.session.findUnique({
    where: { sessionToken: token },
    include: {
      user: {
        select: {
          id: true,
          isActive: true,
          lockedUntilReset: true,
          role: true,
        },
      },
    },
  });

  const idleMinutes = Math.max(5, Number(process.env.SESSION_IDLE_MINUTES) || 30);
  if (!session || session.userId !== payload.userId || session.expires < new Date() ||
      session.updatedAt.getTime() < Date.now() - idleMinutes * 60_000) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    }
    return {
      error: NextResponse.json(
        { success: false, error: 'Session expired. Please sign in again.' },
        { status: 401 },
      ),
    };
  }

  if (!session.user.isActive) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Account is deactivated', code: 'ACCOUNT_DEACTIVATED' },
        { status: 403 },
      ),
    };
  }

  if (session.user.lockedUntilReset) {
    return {
      error: NextResponse.json(
        {
          success: false,
          error: 'Account is locked. Reset your password to continue.',
          code: 'ACCOUNT_LOCKED',
        },
        { status: 403 },
      ),
    };
  }

  const role = session.user.role;
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Insufficient permissions' },
        { status: 403 },
      ),
    };
  }

  await prisma.session.update({ where: { id: session.id }, data: { updatedAt: new Date() } });
  return { payload: { ...payload, role } };
}

export async function requireAdmin(request: NextRequest) {
  return requireAuth(request, ['ADMIN']);
}

export function getClientIp(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}
