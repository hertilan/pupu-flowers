import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-middleware';
import { getEffectiveAccess } from '@/lib/rbac';

/** Current user's effective permissions for sidebar and UI gating */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const access = await getEffectiveAccess(auth.payload.userId, auth.payload.role);

  return NextResponse.json({
    success: true,
    data: {
      userId: auth.payload.userId,
      platformRole: auth.payload.role,
      ...access,
    },
  });
}
