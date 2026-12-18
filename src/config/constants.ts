export const API_BASE_URL = (() => {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) return '/api';
  try {
    const parsed = new URL(raw);
    if (!parsed.pathname || parsed.pathname === '/') parsed.pathname = '/api';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return raw.replace(/\/$/, '');
  }
})();

export const ROLES = {
  ADMIN: 'ADMIN',
  USER: 'USER',
} as const;

export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',
  DASHBOARD: '/dashboard',
  SETTINGS: '/dashboard/settings',
  CONTACT: '/contact',
} as const;
