import { NextRequest, NextResponse } from 'next/server';
import { destroySession } from '@/lib/auth-service';
import { isAllowedOrigin } from '@/lib/origin';

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization');
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    const cookieToken = request.cookies.get('pupu_session')?.value;
    if (cookieToken && !isAllowedOrigin(request, true)) return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
    let token = cookieToken || bearer;
    if (!token) {
      try {
        const body = await request.json();
        token = body?.token || null;
      } catch {
        token = null;
      }
    }

    if (token) {
      await destroySession(token);
    }

    const response = NextResponse.json({ success: true, message: 'Logged out' });
    response.cookies.set('pupu_session', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
    return response;
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json(
      { success: false, error: 'Logout failed' },
      { status: 500 },
    );
  }
}
