import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { issueOtp, sendOtpEmail } from '@/lib/auth-service';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    const limited = checkRateLimit(request, 'auth:register', 10, 15 * 60_000);
    if (limited) return limited;
    const { email, password, name, phone } = await request.json();

    if (!email || !password || !name) {
      return NextResponse.json(
        { success: false, error: 'Name, email and password are required' },
        { status: 400 },
      );
    }

    const phoneValue = String(phone || '').trim();
    if (!phoneValue || phoneValue.length < 9) {
      return NextResponse.json(
        { success: false, error: 'Phone number is required' },
        { status: 400 },
      );
    }

    if (String(password).length < 6) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 6 characters' },
        { status: 400 },
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      return NextResponse.json(
        { success: false, error: 'Email already registered' },
        { status: 409 },
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: String(name).trim(),
        phone: phoneValue,
        passwordHash,
        role: 'USER',
        isVerified: false,
        isActive: true,
        mfaEnabled: false,
      },
    });

    const code = await issueOtp(user.id, 'EMAIL_VERIFY');
    try {
      await sendOtpEmail({ email: user.email, name: user.name }, code);
    } catch (err) {
      console.error('Failed to send registration OTP', err);
      return NextResponse.json(
        {
          success: false,
          error: 'Account created but verification email failed. Use resend code from login.',
          code: 'OTP_EMAIL_FAILED',
          data: { email: user.email },
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        requiresVerification: true,
        data: { email: user.email, purpose: 'EMAIL_VERIFY' },
        message: 'Account created. Enter the verification code sent to your email.',
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error registering user:', error);
    return NextResponse.json(
      { success: false, error: 'Registration failed' },
      { status: 500 },
    );
  }
}
