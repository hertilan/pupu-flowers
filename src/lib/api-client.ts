import type { RegisterValues } from '@/lib/validations/auth';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

export type AuthChallenge = {
  success: boolean;
  requiresVerification?: boolean;
  requiresMfa?: boolean;
  message?: string;
  error?: string;
  code?: string;
  attempts?: number;
  remaining?: number;
  data?: {
    token?: string;
    user?: unknown;
    email?: string;
    purpose?: 'EMAIL_VERIFY' | 'LOGIN_MFA';
    access?: {
      isAdmin?: boolean;
      isRoot?: boolean;
      allAccess?: boolean;
      permissions?: string[];
      codes?: string[];
      grantable?: string[];
    };
  };
};

class ApiClient {
  private token: string | null = null;

  setToken(token: string) {
    this.token = token === 'cookie-session' ? null : token;
    if (typeof window !== 'undefined') localStorage.setItem('authToken', token);
  }

  clearToken() {
    this.token = null;
    if (typeof window !== 'undefined') localStorage.removeItem('authToken');
  }

  loadToken() {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('authToken');
      this.token = saved === 'cookie-session' ? null : saved;
    }
  }

  getToken() {
    this.loadToken();
    return this.token;
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = { 'Content-Type': 'application/json' };
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    return headers;
  }

  async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    this.loadToken();
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      credentials: 'same-origin',
      headers: { ...this.getHeaders(), ...(options.headers || {}) },
    });

    const body = await response.json().catch(() => ({
      success: false,
      error: 'Request failed',
    }));

    if (!response.ok || body?.success === false) {
      throw Object.assign(new Error(body.error || body.message || `HTTP ${response.status}`), {
        code: body.code,
        attempts: body.attempts,
        remaining: body.remaining,
        status: response.status,
        data: body.data,
      });
    }

    return body as T;
  }

  get<T>(endpoint: string) {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  post<T>(endpoint: string, body: unknown) {
    return this.request<T>(endpoint, { method: 'POST', body: JSON.stringify(body) });
  }

  put<T>(endpoint: string, body: unknown) {
    return this.request<T>(endpoint, { method: 'PUT', body: JSON.stringify(body) });
  }

  patch<T>(endpoint: string, body: unknown) {
    return this.request<T>(endpoint, { method: 'PATCH', body: JSON.stringify(body) });
  }

  delete<T>(endpoint: string) {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }

  login(email: string, password: string) {
    return this.post<AuthChallenge>('/auth/login', { email, password });
  }

  register(data: RegisterValues | { name?: string; firstName?: string; lastName?: string; email: string; password: string }) {
    const name = 'name' in data && data.name
      ? data.name
      : `${(data as RegisterValues).firstName || ''} ${(data as RegisterValues).lastName || ''}`.trim();

    return this.post<AuthChallenge>('/auth/register', {
      ...data,
      name,
    });
  }

  verifyOtp(email: string, code: string, purpose: 'EMAIL_VERIFY' | 'LOGIN_MFA') {
    return this.post<AuthChallenge>('/auth/verify-otp', { email, code, purpose });
  }

  resendOtp(email: string, purpose: 'EMAIL_VERIFY' | 'LOGIN_MFA') {
    return this.post<{ success: boolean; message: string }>('/auth/resend-otp', { email, purpose });
  }

  async logout() {
    const token = this.getToken();
    try {
      await this.post('/auth/logout', token ? { token } : {});
    } catch {
      // still clear local session
    } finally {
      this.clearToken();
    }
  }

  getProfile() {
    return this.get<unknown>('/profile');
  }

  updateProfile(data: unknown) {
    return this.patch<unknown>('/profile', data);
  }

  changePassword(data: { currentPassword: string; newPassword: string }) {
    return this.post<unknown>('/profile/change-password', data);
  }

  getUsers(params?: Record<string, string>) {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get<unknown>(`/users${query}`);
  }

  async uploadFile(file: File): Promise<{ url: string }> {
    this.loadToken();
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(`${API_BASE_URL}/upload`, {
      method: 'POST',
      headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
      body: formData,
    });
    if (!response.ok) throw new Error('Upload failed');
    return response.json();
  }
}

export const apiClient = new ApiClient();
