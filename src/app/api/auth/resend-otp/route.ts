import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { issueOtp, sendOtpEmail } from '@/lib/auth-service';
import { checkRateLimit } from '@/lib/rate-limit';
import type { OtpPurpose } from '@prisma/client';

export async function POST(request: NextRequest) {
  try {
    const limited = checkRateLimit(request, 'auth:resend-otp', 8, 15 * 60_000);
    if (limited) return limited;
    const { email, purpose } = await request.json();

    if (!email || !purpose) {
      return NextResponse.json(
        { success: false, error: 'Email and purpose are required' },
        { status: 400 },
      );
    }

    if (!['EMAIL_VERIFY', 'LOGIN_MFA'].includes(purpose)) {
      return NextResponse.json(
        { success: false, error: 'Invalid OTP purpose' },
        { status: 400 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
    });

    // Avoid enumeration
    if (!user || !user.isActive || user.lockedUntilReset) {
      return NextResponse.json({
        success: true,
        message: 'If the account is eligible, a new code has been sent.',
      });
    }

    if (purpose === 'EMAIL_VERIFY' && user.isVerified) {
      return NextResponse.json({
        success: true,
        message: 'Account already verified. You can sign in.',
      });
    }

    if (purpose === 'LOGIN_MFA' && !user.mfaEnabled) {
      return NextResponse.json({
        success: false,
        error: 'MFA is not enabled for this account',
      }, { status: 400 });
    }

    const code = await issueOtp(user.id, purpose as OtpPurpose);
    try {
      await sendOtpEmail({ email: user.email, name: user.name }, code);
    } catch (err) {
      console.error('Resend OTP failed', err);
      return NextResponse.json(
        { success: false, error: 'Could not send verification email' },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      message: 'A new verification code has been sent.',
    });
  } catch (error) {
    console.error('Resend OTP error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to resend code' },
      { status: 500 },
    );
  }
}
