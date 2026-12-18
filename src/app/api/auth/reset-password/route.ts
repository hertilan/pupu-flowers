import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';

export async function POST(request: NextRequest) {
  try {
    const { token, password } = await request.json();

    if (!token || !password) {
      return NextResponse.json(
        { success: false, error: 'Token and password are required' },
        { status: 400 },
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 6 characters' },
        { status: 400 },
      );
    }

    const resetRecord = await prisma.passwordReset.findUnique({ where: { token } });

    if (!resetRecord || resetRecord.used || resetRecord.expiresAt < new Date()) {
      return NextResponse.json(
        {
          success: false,
          error: 'Reset link is invalid or has expired. Please request a new one.',
        },
        { status: 400 },
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetRecord.userId },
        data: {
          passwordHash: hashedPassword,
          failedLoginAttempts: 0,
          lastFailedLoginAt: null,
          lockedUntilReset: false,
          // unlocking via reset also confirms email ownership
          isVerified: true,
        },
      }),
      prisma.passwordReset.update({
        where: { token },
        data: { used: true },
      }),
      prisma.session.deleteMany({
        where: { userId: resetRecord.userId },
      }),
      prisma.authOtp.updateMany({
        where: { userId: resetRecord.userId, used: false },
        data: { used: true },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: 'Password reset successfully. You can now sign in with your new password.',
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to reset password' },
      { status: 500 },
    );
  }
}
