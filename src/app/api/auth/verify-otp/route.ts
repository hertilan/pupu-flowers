import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  clearLoginFailures,
  createSessionForUser,
  toPublicUser,
  verifyOtpCode,
} from '@/lib/auth-service';
import { getEffectiveAccess } from '@/lib/rbac';
import { checkRateLimit } from '@/lib/rate-limit';
import { CART_COOKIE_NAME, clearCartCookie, mergeAnonymousCartIntoUser } from '@/lib/flowers/cart';
import type { OtpPurpose } from '@prisma/client';

export async function POST(request: NextRequest) {
  try {
    const limited = checkRateLimit(request, 'auth:verify-otp', 15, 15 * 60_000);
    if (limited) return limited;
    const { email, code, purpose } = await request.json();

    if (!email || !code || !purpose) {
      return NextResponse.json(
        { success: false, error: 'Email, code and purpose are required' },
        { status: 400 },
      );
    }

    if (!['EMAIL_VERIFY', 'LOGIN_MFA'].includes(purpose)) {
      return NextResponse.json(
        { success: false, error: 'Invalid OTP purpose' },
        { status: 400 },
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Invalid verification request' },
        { status: 400 },
      );
    }

    if (user.lockedUntilReset) {
      return NextResponse.json(
        {
          success: false,
          error: 'Account is locked. Reset your password before continuing.',
          code: 'ACCOUNT_LOCKED',
        },
        { status: 403 },
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { success: false, error: 'Account is deactivated', code: 'ACCOUNT_DEACTIVATED' },
        { status: 403 },
      );
    }

    const ok = await verifyOtpCode(user.id, purpose as OtpPurpose, String(code).trim());
    if (!ok) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired verification code' },
        { status: 400 },
      );
    }

    if (purpose === 'EMAIL_VERIFY' && !user.isVerified) {
      await prisma.user.update({
        where: { id: user.id },
        data: { isVerified: true },
      });
      user.isVerified = true;
    }

    await clearLoginFailures(user.id);
    const token = await createSessionForUser(user);
    const access = await getEffectiveAccess(user.id, user.role);
    const anonCartToken = request.cookies.get(CART_COOKIE_NAME)?.value;
    await mergeAnonymousCartIntoUser(anonCartToken, user.id);

    const response = NextResponse.json({
      success: true,
      data: {
        token,
        user: toPublicUser(user),
        access,
      },
      message: 'Verification successful',
    });
    if (anonCartToken) clearCartCookie(response);
    return response;
  } catch (error) {
    console.error('Verify OTP error:', error);
    return NextResponse.json(
      { success: false, error: 'Verification failed' },
      { status: 500 },
    );
  }
}
