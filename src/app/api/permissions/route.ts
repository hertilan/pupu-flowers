import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-middleware';
import { appAcl } from '@/constants/acl';

/** Developer catalog from appAcl — not loaded from DB. */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const permissions = appAcl.flatMap((g) =>
    g.permissions.map((code) => {
      const suffix = code.split('_').pop() || 'VIEW';
      return {
        id: code,
        code,
        label: code.replaceAll('_', ' '),
        resource: g.group,
        resourceLabel: g.label,
        action: suffix,
        scope: 'BUSINESS' as const,
      };
    }),
  );

  const grouped = permissions.reduce<Record<string, typeof permissions>>((acc, p) => {
    const key = p.resource;
    if (!acc[key]) acc[key] = [];
    acc[key].push(p);
    return acc;
  }, {});

  return NextResponse.json({
    success: true,
    data: { permissions, grouped },
  });
}
