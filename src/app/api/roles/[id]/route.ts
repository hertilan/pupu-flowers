import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth-middleware';
import { SYSTEM_TENANT, setRolePermissionsFromCatalog } from '@/lib/rbac';
import { z } from 'zod';

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().nullable().optional(),
  permissionCodes: z.array(z.string()).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(request, ['ADMIN']);
  if (auth.error) return auth.error;

  const { id } = await params;
  const role = await prisma.role.findFirst({
    where: { id, tenantKey: SYSTEM_TENANT },
    include: {
      permissions: { include: { permission: true } },
    },
  });

  if (!role) {
    return NextResponse.json({ success: false, error: 'Role not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: role });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(request, ['ADMIN']);
  if (auth.error) return auth.error;

  const { id } = await params;
  const role = await prisma.role.findFirst({
    where: { id, tenantKey: SYSTEM_TENANT },
  });
  if (!role) {
    return NextResponse.json({ success: false, error: 'Role not found' }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.errors[0]?.message || 'Invalid input' },
      { status: 400 },
    );
  }

  const d = parsed.data;
  await prisma.role.update({
    where: { id },
    data: {
      ...(d.name !== undefined && { name: d.name }),
      ...(d.description !== undefined && { description: d.description }),
    },
  });

  if (d.permissionCodes) {
    await setRolePermissionsFromCatalog(id, d.permissionCodes);
  }

  const full = await prisma.role.findUnique({
    where: { id },
    include: {
      permissions: { include: { permission: true } },
    },
  });

  return NextResponse.json({ success: true, data: full, message: 'Role updated' });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(request, ['ADMIN']);
  if (auth.error) return auth.error;

  const { id } = await params;
  const role = await prisma.role.findFirst({
    where: { id, tenantKey: SYSTEM_TENANT },
  });
  if (!role) {
    return NextResponse.json({ success: false, error: 'Role not found' }, { status: 404 });
  }
  if (role.isSystem || role.key === 'ADMIN' || role.key === 'USER') {
    return NextResponse.json(
      { success: false, error: 'Cannot delete system platform roles' },
      { status: 403 },
    );
  }

  await prisma.role.delete({ where: { id } });
  return NextResponse.json({ success: true, message: 'Role deleted' });
}
