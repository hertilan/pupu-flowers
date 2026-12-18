import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth-middleware';

// GET /api/contact/[id] - Get a single contact message (super admin only)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request, ['ADMIN']);
  if (auth.error) return auth.error;

  const { id } = await params;

  const message = await prisma.contactMessage.findUnique({ where: { id } });
  if (!message) {
    return NextResponse.json({ success: false, error: 'Message not found' }, { status: 404 });
  }

  // Auto-mark as READ when viewed
  if (message.status === 'UNREAD') {
    await prisma.contactMessage.update({
      where: { id },
      data: { status: 'READ' },
    });
  }

  return NextResponse.json({ success: true, data: message });
}

// PATCH /api/contact/[id] - Update status (super admin only)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request, ['ADMIN']);
  if (auth.error) return auth.error;

  const { id } = await params;
  const { status } = await request.json();

  if (!['UNREAD', 'READ', 'REPLIED'].includes(status)) {
    return NextResponse.json({ success: false, error: 'Invalid status' }, { status: 400 });
  }

  const message = await prisma.contactMessage.update({
    where: { id },
    data: { status },
  });

  return NextResponse.json({ success: true, data: message });
}
