import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth-middleware';
import {
  SYSTEM_TENANT,
  ensurePlatformRoles,
  setRolePermissionsFromCatalog,
} from '@/lib/rbac';
import { slugifyRoleKey } from '@/lib/permissions-catalog';
import { z } from 'zod';

const createSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  key: z.string().min(2).max(64).optional(),
  permissionCodes: z.array(z.string()).default([]),
});

/** Platform (SYSTEM) roles — ADMIN & USER always available without a business */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['ADMIN']);
  if (auth.error) return auth.error;

  await ensurePlatformRoles();

  const roles = await prisma.role.findMany({
    where: { tenantKey: SYSTEM_TENANT },
    include: {
      permissions: { include: { permission: true } },
    },
    orderBy: { key: 'asc' },
  });

  // Platform ADMIN/USER live on User.role — surface user counts for those system roles.
  const [adminCount, userCount] = await Promise.all([
    prisma.user.count({ where: { role: 'ADMIN' } }),
    prisma.user.count({ where: { role: 'USER' } }),
  ]);

  const data = roles.map((role) => {
    if (role.key === 'ADMIN') return { ...role, _count: { users: adminCount } };
    if (role.key === 'USER') return { ...role, _count: { users: userCount } };
    return role;
  });

  return NextResponse.json({ success: true, data });
}

/** Create a custom platform-level role (optional). ADMIN/USER are system and already exist. */
export async function POST(request: NextRequest) {
  const auth = await requireAuth(request, ['ADMIN']);
  if (auth.error) return auth.error;

  await ensurePlatformRoles();

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.errors[0]?.message || 'Invalid input' },
      { status: 400 },
    );
  }

  const key = (parsed.data.key || slugifyRoleKey(parsed.data.name)).toUpperCase();
  if (key === 'ADMIN' || key === 'USER') {
    return NextResponse.json(
      { success: false, error: 'ADMIN and USER are reserved platform roles' },
      { status: 400 },
    );
  }

  const existing = await prisma.role.findUnique({
    where: { tenantKey_key: { tenantKey: SYSTEM_TENANT, key } },
  });
  if (existing) {
    return NextResponse.json({ success: false, error: 'Role key already exists' }, { status: 409 });
  }

  const role = await prisma.role.create({
    data: {
      businessId: null,
      tenantKey: SYSTEM_TENANT,
      key,
      name: parsed.data.name,
      description: parsed.data.description || null,
      isSystem: false,
      isTemplate: false,
    },
  });

  await setRolePermissionsFromCatalog(role.id, parsed.data.permissionCodes);

  const full = await prisma.role.findUnique({
    where: { id: role.id },
    include: {
      permissions: { include: { permission: true } },
    },
  });

  return NextResponse.json({ success: true, data: full }, { status: 201 });
}
