import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { generateToken, JWTPayload } from '@/lib/jwt';
import { sendEmail, renderTemplate } from '@/lib/email';
import type { OtpPurpose, User } from '@prisma/client';
import { siteConfig } from '@/config/site.config';
import { cookies } from 'next/headers';

export const MAX_FAILED_LOGINS = 5;
export const SESSION_DAYS = 7;
export const OTP_TTL_MS = 10 * 60 * 1000;

export type PublicUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  avatarUrl: string | null;
  isVerified: boolean;
  mfaEnabled: boolean;
};

export function toPublicUser(user: Pick<User, 'id' | 'email' | 'name' | 'role' | 'avatarUrl' | 'isVerified' | 'mfaEnabled'>): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl,
    isVerified: user.isVerified,
    mfaEnabled: user.mfaEnabled,
  };
}

export async function createSessionForUser(user: Pick<User, 'id' | 'email' | 'name' | 'role'>) {
  const token = generateToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  } satisfies JWTPayload);

  await prisma.session.create({
    data: {
      userId: user.id,
      sessionToken: token,
      expires: new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  const jar = await cookies();
  jar.set('pupu_session', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: SESSION_DAYS * 86400 });
  // The browser only receives a presence marker; the JWT remains in an HttpOnly cookie.
  return 'cookie-session';
}

export async function destroySession(token: string) {
  await prisma.session.deleteMany({ where: { sessionToken: token } });
}

export async function createPasswordResetToken(userId: string) {
  await prisma.passwordReset.updateMany({
    where: { userId, used: false },
    data: { used: true },
  });

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await prisma.passwordReset.create({
    data: { userId, token, expiresAt },
  });

  return token;
}

export function appUrl(path: string) {
  const base = siteConfig.url;
  return `${base.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function sendPasswordResetEmail(user: { email: string; name: string }, token: string) {
  const resetUrl = appUrl(`/reset-password?token=${token}`);
  await sendEmail({
    to: user.email,
    subject: `Reset your ${siteConfig.name} password`,
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: auto;">
        <h2 style="color:${siteConfig.colors.primary};">Password Reset</h2>
        <p>Hello ${user.name},</p>
        <p>Click the button below to set a new password:</p>
        <a href="${resetUrl}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:${siteConfig.colors.primary};color:#fff;border-radius:8px;text-decoration:none;font-weight:bold;">
          Reset Password
        </a>
        <p style="color:#4a4a6a;font-size:13px;">This link expires in 1 hour.</p>
      </div>
    `,
  });
}

export async function sendAccountLockedAlert(user: { email: string; name: string }, resetToken: string) {
  const resetUrl = appUrl(`/reset-password?token=${resetToken}`);
  await sendEmail({
    to: user.email,
    subject: `${siteConfig.name} security alert — account locked`,
    html: `
      <div style="font-family: sans-serif; max-width: 520px; margin: auto;">
        <h2 style="color:${siteConfig.colors.accent};">Account temporarily locked</h2>
        <p>Hello ${user.name},</p>
        <p>We detected <strong>${MAX_FAILED_LOGINS} failed login attempts</strong> on your ${siteConfig.name} account.</p>
        <p>For your security, sign-in with this email is <strong>blocked</strong> until you reset your password and sign in with the new password.</p>
        <a href="${resetUrl}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:${siteConfig.colors.primary};color:#fff;border-radius:8px;text-decoration:none;font-weight:bold;">
          Reset Password Now
        </a>
        <p style="color:#4a4a6a;font-size:13px;">If this was not you, reset immediately and contact support.</p>
      </div>
    `,
  });
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 999999));
}

export async function issueOtp(userId: string, purpose: OtpPurpose) {
  await prisma.authOtp.updateMany({
    where: { userId, purpose, used: false },
    data: { used: true },
  });

  const code = generateOtpCode();
  const codeHash = await bcrypt.hash(code, 10);

  await prisma.authOtp.create({
    data: {
      userId,
      purpose,
      codeHash,
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
  });

  return code;
}

export async function sendOtpEmail(user: { email: string; name: string }, code: string) {
  let html: string;
  try {
    html = renderTemplate('otp-verification.html', {
      otpCode: code,
      email: user.email,
      name: user.name,
    });
  } catch {
    html = `
      <div style="font-family:sans-serif;max-width:480px;margin:auto;">
        <h2 style="color:${siteConfig.colors.primary};">Verification code</h2>
        <p>Hello ${user.name},</p>
        <p>Your ${siteConfig.name} code is:</p>
        <p style="font-size:32px;font-weight:800;letter-spacing:8px;">${code}</p>
        <p>Expires in 10 minutes.</p>
      </div>
    `;
  }

  await sendEmail({
    to: user.email,
    subject: `Your ${siteConfig.name} verification code`,
    html,
  });
}

export async function verifyOtpCode(userId: string, purpose: OtpPurpose, code: string) {
  const record = await prisma.authOtp.findFirst({
    where: {
      userId,
      purpose,
      used: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) return false;

  const ok = await bcrypt.compare(code, record.codeHash);
  if (!ok) return false;

  await prisma.authOtp.update({
    where: { id: record.id },
    data: { used: true },
  });

  return true;
}

/** Record a failed login. Locks after MAX_FAILED_LOGINS and emails reset link. */
export async function recordFailedLogin(user: User) {
  const attempts = user.failedLoginAttempts + 1;
  const shouldLock = attempts >= MAX_FAILED_LOGINS;

  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: attempts,
      lastFailedLoginAt: new Date(),
      lockedUntilReset: shouldLock ? true : user.lockedUntilReset,
    },
  });

  if (shouldLock) {
    const resetToken = await createPasswordResetToken(user.id);
    try {
      await sendAccountLockedAlert({ email: user.email, name: user.name }, resetToken);
    } catch (err) {
      console.error('Failed to send lock alert email', err);
    }

    return {
      locked: true as const,
      attempts,
      message:
        'Too many failed login attempts. This email is locked until you reset your password. Check your inbox for a reset link.',
    };
  }

  return {
    locked: false as const,
    attempts,
    remaining: MAX_FAILED_LOGINS - attempts,
    message: `Invalid email or password. ${MAX_FAILED_LOGINS - attempts} attempt(s) remaining before this account is locked.`,
  };
}

export async function clearLoginFailures(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: {
      failedLoginAttempts: 0,
      lastFailedLoginAt: null,
      lockedUntilReset: false,
    },
  });
}
