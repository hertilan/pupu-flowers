export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  role: UserRole;
  avatarUrl?: string | null;
  isVerified: boolean;
  isActive?: boolean;
  mfaEnabled?: boolean;
  lockedUntilReset?: boolean;
  createdAt: Date | string;
  updatedAt?: Date | string;
}

export type UserRole = 'ADMIN' | 'USER';

export interface AuthResponse {
  success: boolean;
  message: string;
  data?: {
    token: string;
    user: User;
  };
  error?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export type ContactMessageStatus = 'UNREAD' | 'READ' | 'REPLIED';

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  replyMessage?: string | null;
  repliedAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}
