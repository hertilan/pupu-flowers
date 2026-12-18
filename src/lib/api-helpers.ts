// Prisma query helper types
export type WhereInput = Record<string, unknown>;

// Standard error response
export interface ErrorResponse {
  success: false;
  error: string;
  code?: string;
}

// Standardize error handling
export function handleApiError(error: unknown, defaultMessage = 'An error occurred') {
  const message = error instanceof Error ? error.message : defaultMessage;
  return {
    success: false,
    error: message,
  };
}
