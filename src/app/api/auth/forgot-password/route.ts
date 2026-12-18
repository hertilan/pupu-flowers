import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  createPasswordResetToken,
  sendPasswordResetEmail,
} from '@/lib/auth-service';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    const limited = checkRateLimit(request, 'auth:forgot', 8, 15 * 60_000);
    if (limited) return limited;
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json({ success: false, error: 'Email is required' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
    });

    // Always return success to prevent email enumeration
    if (!user) {
      return NextResponse.json({
        success: true,
        message: 'If an account exists, a reset link has been sent.',
      });
    }

    const token = await createPasswordResetToken(user.id);

    try {
      await sendPasswordResetEmail({ email: user.email, name: user.name }, token);
    } catch (err) {
      console.error('Forgot password email failed', err);
      return NextResponse.json(
        { success: false, error: 'Failed to send reset email. Try again shortly.' },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      message: 'If an account exists, a reset link has been sent.',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json({ success: false, error: 'Failed to process request' }, { status: 500 });
  }
}
