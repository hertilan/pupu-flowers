import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth-middleware';
import { userHasAnyCatalogPermission } from '@/lib/rbac';
import bcrypt from 'bcryptjs';

const userSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  role: true,
  avatarUrl: true,
  isVerified: true,
  isActive: true,
  mfaEnabled: true,
  lockedUntilReset: true,
  createdAt: true,
  updatedAt: true,
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const allowed = await userHasAnyCatalogPermission(
    auth.payload.userId,
    auth.payload.role,
    ['USERS_PATH', 'USERS_VIEW'],
  );
  if (!allowed) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await params;
    const user = await prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });

    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch user' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const allowed = await userHasAnyCatalogPermission(
    auth.payload.userId,
    auth.payload.role,
    ['USERS_EDIT'],
  );
  if (!allowed) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await params;
    const { name, role, phone, isVerified, isActive, mfaEnabled, password, lockedUntilReset } =
      await request.json();

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    if (role !== undefined && !['ADMIN', 'USER'].includes(role)) {
      return NextResponse.json({ success: false, error: 'Invalid platform role' }, { status: 400 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: any = {};
    if (name !== undefined) updateData.name = String(name).trim();
    if (role !== undefined) updateData.role = role;
    if (phone !== undefined) {
      updateData.phone = typeof phone === 'string' && phone.trim() ? phone.trim() : null;
    }
    if (isVerified !== undefined) updateData.isVerified = Boolean(isVerified);
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);
    if (mfaEnabled !== undefined) updateData.mfaEnabled = Boolean(mfaEnabled);
    if (lockedUntilReset !== undefined) updateData.lockedUntilReset = Boolean(lockedUntilReset);
    if (password) updateData.passwordHash = await bcrypt.hash(password, 10);

    if (isActive === false) {
      await prisma.session.deleteMany({ where: { userId: id } });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: userSelect,
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: 'User updated successfully',
    });
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json({ success: false, error: 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const allowed = await userHasAnyCatalogPermission(
    auth.payload.userId,
    auth.payload.role,
    ['USERS_DELETE'],
  );
  if (!allowed) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await params;

    if (id === auth.payload.userId) {
      return NextResponse.json(
        { success: false, error: 'Cannot delete your own account' },
        { status: 403 },
      );
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    await prisma.user.delete({ where: { id } });

    return NextResponse.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete user' }, { status: 500 });
  }
}
