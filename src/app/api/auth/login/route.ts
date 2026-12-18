import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import {
  clearLoginFailures,
  createSessionForUser,
  issueOtp,
  recordFailedLogin,
  sendOtpEmail,
  toPublicUser,
} from '@/lib/auth-service';
import { getEffectiveAccess } from '@/lib/rbac';
import { checkRateLimit } from '@/lib/rate-limit';
import { CART_COOKIE_NAME, clearCartCookie, mergeAnonymousCartIntoUser } from '@/lib/flowers/cart';

export async function POST(request: NextRequest) {
  try {
    const limited = checkRateLimit(request, 'auth:login', 15, 15 * 60_000);
    if (limited) return limited;
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password required' },
        { status: 400 },
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password' },
        { status: 401 },
      );
    }

    if (user.lockedUntilReset) {
      return NextResponse.json(
        {
          success: false,
          error:
            'This account is locked after too many failed login attempts. Reset your password to unlock, then sign in with the new password.',
          code: 'ACCOUNT_LOCKED',
        },
        { status: 403 },
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        {
          success: false,
          error: 'This account has been deactivated. Contact an administrator.',
          code: 'ACCOUNT_DEACTIVATED',
        },
        { status: 403 },
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      const result = await recordFailedLogin(user);
      return NextResponse.json(
        {
          success: false,
          error: result.message,
          code: result.locked ? 'ACCOUNT_LOCKED' : 'INVALID_CREDENTIALS',
          attempts: result.attempts,
          remaining: result.locked ? 0 : result.remaining,
        },
        { status: result.locked ? 429 : 401 },
      );
    }

    await clearLoginFailures(user.id);

    // Email verification required
    if (!user.isVerified) {
      const code = await issueOtp(user.id, 'EMAIL_VERIFY');
      try {
        await sendOtpEmail({ email: user.email, name: user.name }, code);
      } catch (err) {
        console.error('Failed to send verification OTP', err);
        return NextResponse.json(
          { success: false, error: 'Could not send verification email. Try again shortly.' },
          { status: 500 },
        );
      }

      return NextResponse.json({
        success: true,
        requiresVerification: true,
        data: { email: user.email, purpose: 'EMAIL_VERIFY' },
        message: 'Enter the verification code we sent to your email to continue.',
      });
    }

    // Optional MFA
    if (user.mfaEnabled) {
      const code = await issueOtp(user.id, 'LOGIN_MFA');
      try {
        await sendOtpEmail({ email: user.email, name: user.name }, code);
      } catch (err) {
        console.error('Failed to send MFA OTP', err);
        return NextResponse.json(
          { success: false, error: 'Could not send MFA code. Try again shortly.' },
          { status: 500 },
        );
      }

      return NextResponse.json({
        success: true,
        requiresMfa: true,
        data: { email: user.email, purpose: 'LOGIN_MFA' },
        message: 'Enter the MFA code we sent to your email to finish signing in.',
      });
    }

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
      message: 'Login successful',
    });
    if (anonCartToken) clearCartCookie(response);
    return response;
  } catch (error) {
    console.error('Error logging in:', error);
    return NextResponse.json(
      { success: false, error: 'Authentication failed' },
      { status: 500 },
    );
  }
}
