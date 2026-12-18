'use client';
import { authDestination } from '@/lib/auth-destination';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema, RegisterValues } from '@/lib/validations/auth';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Eye, EyeOff } from 'lucide-react';
import Logo from '@/components/brand/Logo';
import type { AuthChallenge } from '@/lib/api-client';
import { siteConfig } from '@/config/site.config';

type Challenge = { email: string; purpose: 'EMAIL_VERIFY' | 'LOGIN_MFA' };

export default function RegisterPage() {
  const { register: registerAuth, verifyOtp, resendOtp } = useAuth();
  const [customError, setCustomError] = useState('');
  const [info, setInfo] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [otpCode, setOtpCode] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: '',
    },
  });

  const onSubmit = async (data: RegisterValues) => {
    setCustomError('');
    setInfo('');
    try {
      const result = await registerAuth.mutateAsync(data) as AuthChallenge;
      if (result.requiresVerification) {
        setChallenge({
          email: result.data?.email || data.email,
          purpose: 'EMAIL_VERIFY',
        });
        setInfo(result.message || 'Enter the verification code sent to your email.');
        return;
      }
      if (result.data?.token) {
        const role = (result.data.user as { role?: string } | undefined)?.role;
        window.location.assign(authDestination(role));
      }
    } catch (err) {
      setCustomError((err as unknown as { message?: string })?.message || 'Registration failed');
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
        window.location.assign(authDestination(role));
      }
    } catch (err) {
      setCustomError((err as Error).message || 'Verification failed');
    }
  };

  const isLoading = registerAuth.isPending || verifyOtp.isPending || resendOtp.isPending;

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-primary/5 to-primary/10 dark:from-primary/20 dark:to-primary/10 py-8">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="flex justify-center">
            <Logo variant="full" size={48} priority />
          </div>
          <div>
            <CardTitle>{challenge ? 'Verify Email' : 'Create account'}</CardTitle>
            <CardDescription>
              {challenge
                ? `Enter the 6-digit code sent to ${challenge.email}`
                : `Create your ${siteConfig.name} account to get started`}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {customError && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{customError}</AlertDescription>
            </Alert>
          )}
          {info && !customError && (
            <Alert className="mb-4">
              <AlertDescription>{info}</AlertDescription>
            </Alert>
          )}

          {challenge ? (
            <form onSubmit={onVerifyOtp} className="space-y-4">
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={isLoading}
                className="tracking-[0.35em] text-center text-lg font-semibold"
              />
              <Button type="submit" className="w-full" disabled={isLoading || otpCode.length !== 6}>
                {verifyOtp.isPending ? 'Verifying...' : 'Verify & Continue'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                disabled={isLoading}
                onClick={() => resendOtp.mutate({ email: challenge.email, purpose: challenge.purpose })}
              >
                Resend code
              </Button>
            </form>
          ) : (
            <>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="firstName" className="block text-sm font-medium mb-1">First Name</label>
                    <Input id="firstName" placeholder="John" {...register('firstName')} disabled={isLoading} className={errors.firstName ? 'border-destructive' : ''} />
                    {errors.firstName && <p className="text-destructive text-xs mt-1">{errors.firstName.message}</p>}
                  </div>
                  <div>
                    <label htmlFor="lastName" className="block text-sm font-medium mb-1">Last Name</label>
                    <Input id="lastName" placeholder="Doe" {...register('lastName')} disabled={isLoading} className={errors.lastName ? 'border-destructive' : ''} />
                    {errors.lastName && <p className="text-destructive text-xs mt-1">{errors.lastName.message}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="email" className="block text-sm font-medium mb-1">Email</label>
                  <Input id="email" type="email" placeholder="you@example.com" {...register('email')} disabled={isLoading} className={errors.email ? 'border-destructive' : ''} />
                  {errors.email && <p className="text-destructive text-xs mt-1">{errors.email.message}</p>}
                </div>

                <div>
                  <label htmlFor="phone" className="block text-sm font-medium mb-1">Phone Number</label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder={siteConfig.locale.phonePlaceholder}
                    {...register('phone')}
                    disabled={isLoading}
                    className={errors.phone ? 'border-destructive' : ''}
                  />
                  {errors.phone && <p className="text-destructive text-xs mt-1">{errors.phone.message}</p>}
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-medium mb-1">Password</label>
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
                  {errors.password ? (
                    <p className="text-destructive text-xs mt-1">{errors.password.message}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-1">Minimum 6 characters</p>
                  )}
                </div>

                <div className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    id="consent"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    disabled={isLoading}
                    className="mt-0.5 accent-primary cursor-pointer"
                  />
                  <label htmlFor="consent" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
                    By signing up, you agree to the {siteConfig.name}{' '}
                    <Link href="/terms" className="text-primary hover:underline">Terms of Service</Link>
                    {' '}and{' '}
                    <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>.
                  </label>
                </div>

                <Button type="submit" className="w-full" disabled={isLoading || !consentChecked}>
                  {isLoading ? 'Creating account...' : 'Create Account'}
                </Button>
              </form>

              <div className="mt-4 space-y-2 text-center text-sm">
                <p className="text-muted-foreground">
                  Already have an account?{' '}
                  <Link href="/login" className="text-primary hover:underline font-medium">
                    Login here
                  </Link>
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
