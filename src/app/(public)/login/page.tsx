'use client';
import { authDestination } from '@/lib/auth-destination';

import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, LoginValues } from '@/lib/validations/auth';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Logo from '@/components/brand/Logo';
import type { AuthChallenge } from '@/lib/api-client';

type Challenge = {
  email: string;
  purpose: 'EMAIL_VERIFY' | 'LOGIN_MFA';
};

export default function LoginPage() {
  const { login, verifyOtp, resendOtp } = useAuth();
  const [customError, setCustomError] = useState('');
  const [info, setInfo] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [otpCode, setOtpCode] = useState('');

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const getNextUrl = (role?: string) => {
    const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';
    if (typeof window !== 'undefined') {
      const next = new URLSearchParams(window.location.search).get('next');
      if (next && next.startsWith('/') && !next.startsWith('//')) {
        if (isAdmin) {
          if (next.startsWith('/dashboard') || next === '/checkout') return next;
          return '/dashboard';
        }
        if (next !== '/') return next;
      }
    }
    return isAdmin ? '/dashboard' : authDestination(role);
  };

  const finishAuth = (data: AuthChallenge) => {
    if (data.requiresVerification || data.requiresMfa) {
      setChallenge({
        email: data.data?.email || getValues('email'),
        purpose: (data.data?.purpose as Challenge['purpose']) || (data.requiresMfa ? 'LOGIN_MFA' : 'EMAIL_VERIFY'),
      });
      setInfo(data.message || 'Enter the verification code sent to your email.');
      setCustomError('');
      return;
    }

    if (data.data?.token) {
      const role = (data.data.user as { role?: string } | undefined)?.role;
      window.location.assign(getNextUrl(role));
    }
  };

  const onSubmit = async (data: LoginValues) => {
    setCustomError('');
    setInfo('');
    try {
      const result = await login.mutateAsync(data);
      if (result.requiresVerification || result.requiresMfa) {
        finishAuth(result);
        return;
      }
      if (result.data?.token) {
        const role = (result.data.user as { role?: string } | undefined)?.role;
        window.location.assign(getNextUrl(role));
      }
    } catch (err) {
      const e = err as Error & { code?: string };
      setCustomError(e.message || 'Login failed');
    }
  };

  const onVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setCustomError('');
    try {
      const result = await verifyOtp.mutateAsync({
        email: challenge.email,
        code: otpCode,
        purpose: challenge.purpose,
      });
      if (result.data?.token) {
        const role = (result.data.user as { role?: string } | undefined)?.role;
        window.location.assign(getNextUrl(role));
      }
    } catch (err) {
      setCustomError((err as Error).message || 'Verification failed');
    }
  };

  const isLoading = login.isPending || verifyOtp.isPending || resendOtp.isPending;

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-primary/5 to-primary/10 dark:from-primary/20 dark:to-primary/10">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="flex justify-center">
            <Logo variant="full" size={48} priority />
          </div>
          <div>
            <CardTitle>{challenge ? 'Verify Identity' : 'Sign In'}</CardTitle>
            <CardDescription>
              {challenge
                ? `Enter the 6-digit code sent to ${challenge.email}`
                : 'Sign in to your account to continue'}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {customError && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>
                {customError}
                {customError.toLowerCase().includes('locked') && (
                  <>
                    {' '}
                    <Link href="/forgot-password" className="underline font-medium">
                      Reset password
                    </Link>
                  </>
                )}
              </AlertDescription>
            </Alert>
          )}

          {info && !customError && (
            <Alert className="mb-4">
              <AlertDescription>{info}</AlertDescription>
            </Alert>
          )}

          {challenge ? (
            <form onSubmit={onVerifyOtp} className="space-y-4">
              <div>
                <label htmlFor="otp" className="block text-sm font-medium mb-1">
                  Verification Code
                </label>
                <Input
                  id="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  disabled={isLoading}
                  className="tracking-[0.35em] text-center text-lg font-semibold"
                />
              </div>
              <Button type="submit" className="w-full" disabled={isLoading || otpCode.length !== 6}>
                {verifyOtp.isPending ? 'Verifying...' : 'Verify & Continue'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                disabled={isLoading}
                onClick={() =>
                  resendOtp.mutate({ email: challenge.email, purpose: challenge.purpose })
                }
              >
                Resend code
              </Button>
              <button
                type="button"
                className="w-full text-sm text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setChallenge(null);
                  setOtpCode('');
                  setInfo('');
                }}
              >
                Back to sign in
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium mb-1">
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  {...register('email')}
                  disabled={isLoading}
                  className={errors.email ? 'border-destructive' : ''}
                />
                {errors.email && <p className="text-destructive text-xs mt-1">{errors.email.message}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="password" className="block text-sm font-medium">
                    Password
                  </label>
                  <Link href="/forgot-password" className="text-xs text-primary hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    {...register('password')}
                    disabled={isLoading}
                    className={errors.password ? 'border-destructive pr-10' : 'pr-10'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-destructive text-xs mt-1">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          )}

          <div className="mt-6 text-center text-sm space-y-2">
            <p className="text-muted-foreground">
              Don&apos;t have an account?{' '}
              <Link href="/register" className="text-primary hover:underline font-medium">
                Register here
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
