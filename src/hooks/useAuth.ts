import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, AuthChallenge } from '@/lib/api-client';
import { LoginValues, RegisterValues } from '@/lib/validations/auth';
import { fetchAccess, clearAccessCache, setCachedAccess } from '@/lib/access-cache';
import { toast } from 'sonner';

/** Set token + cache access from login payload (no extra round trip). */
function establishSession(data: AuthChallenge) {
  if (!data.data?.token) return false;
  apiClient.setToken(data.data.token);
  if (data.data.access) {
    setCachedAccess(data.data.access);
  }
  return true;
}

export function useAuth() {
  const queryClient = useQueryClient();
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAccess().then(access => {
      if (active) setIsLoggedIn(Boolean(access));
    }).catch(() => {
      if (active) setIsLoggedIn(false);
    });
    return () => { active = false; };
  }, []);

  const login = useMutation({
    mutationFn: async (credentials: LoginValues) => {
      const data = await apiClient.login(credentials.email, credentials.password);
      if (establishSession(data)) setIsLoggedIn(true);
      return data;
    },
    onSuccess: (data) => {
      if (data.data?.token) toast.success('Logged in successfully');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const register = useMutation({
    mutationFn: async (values: RegisterValues) => {
      const data = await apiClient.register(values);
      if (establishSession(data)) setIsLoggedIn(true);
      return data;
    },
    onSuccess: (data) => {
      if (data.data?.token) toast.success('Account created successfully');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const verifyOtp = useMutation({
    mutationFn: async (payload: {
      email: string;
      code: string;
      purpose: 'EMAIL_VERIFY' | 'LOGIN_MFA';
    }) => {
      const data = await apiClient.verifyOtp(payload.email, payload.code, payload.purpose);
      if (establishSession(data)) setIsLoggedIn(true);
      return data;
    },
    onSuccess: (data) => {
      if (data.data?.token) toast.success('Verified successfully');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const resendOtp = useMutation({
    mutationFn: (payload: { email: string; purpose: 'EMAIL_VERIFY' | 'LOGIN_MFA' }) =>
      apiClient.resendOtp(payload.email, payload.purpose),
    onSuccess: (data) => toast.success(data.message || 'Code sent'),
    onError: (error: Error) => toast.error(error.message),
  });

  const logout = async () => {
    // Silent so UI doesn't flash empty before the caller navigates away
    clearAccessCache({ silent: true });
    setIsLoggedIn(false);
    queryClient.clear();
    try {
      await apiClient.logout();
    } finally {
      toast.success('Logged out');
    }
  };

  return { isLoggedIn, login, register, verifyOtp, resendOtp, logout };
}
