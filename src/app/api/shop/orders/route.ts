import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth-middleware';
import { getOptionalUserId } from '@/lib/flowers/cart';
import { prisma } from '@/lib/prisma';
import { createOrder } from '@/lib/flowers/orders';
import { json, shopError, ShopError } from '@/lib/flowers/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { emitShopEvent } from '@/lib/flowers/events';
import { notifyOrderPaid, notifyRefundRequested } from '@/lib/flowers/notifications';

export async function POST(request: NextRequest) {
  try {
    const limited = checkRateLimit(request, 'shop:orders', 20, 10 * 60_000);
    if (limited) return limited;
    const userId = await getOptionalUserId(request);
    return json(await createOrder(userId, await request.json()), 201);
  } catch (error) { return shopError(error); }
}

export async function GET(request: NextRequest) {
  try {
    const orderId = request.nextUrl.searchParams.get('id')?.trim();
    const guestToken = request.nextUrl.searchParams.get('token')?.trim();
    const guestEmail = request.nextUrl.searchParams.get('email')?.trim().toLowerCase();

    if (orderId && (guestToken || guestEmail)) {
      const order = await prisma.flowerOrder.findFirst({
        where: {
          id: orderId,
          ...(guestToken ? { guestToken } : { email: guestEmail }),
        },
        include: { items: true, updates: { orderBy: { createdAt: 'asc' } } },
      });
      if (!order) throw new ShopError('Order not found.', 404);
      return json(order);
    }

    const auth = await requireAuth(request); if (auth.error) return auth.error;
    const user = await prisma.user.findUnique({ where: { id: auth.payload.userId }, select: { email: true } });
    if (orderId) {
      const order = await prisma.flowerOrder.findFirst({
        where: {
          id: orderId,
          OR: [
            { userId: auth.payload.userId },
            ...(user?.email ? [{ email: user.email.toLowerCase() }] : []),
          ],
        },
        include: { items: true, updates: { orderBy: { createdAt: 'asc' } } },
      });
      if (!order) throw new ShopError('Order not found.', 404);
      return json(order);
    }
    return json(await prisma.flowerOrder.findMany({
      where: {
        OR: [
          { userId: auth.payload.userId },
          ...(user?.email ? [{ email: user.email.toLowerCase() }] : []),
        ],
      },
      include: { items: true, updates: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }));
  } catch (error) { return shopError(error); }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = z.discriminatedUnion('action', [
      z.object({ action: z.literal('test-pay'), orderId: z.string().min(1) }),
      z.object({ action: z.literal('refund'), orderId: z.string().min(1), reason: z.string().trim().min(5).max(500), token: z.string().optional() }),
    ]).parse(body);

    const userId = await getOptionalUserId(request);
    const order = await prisma.flowerOrder.findFirst({
      where: {
        id: parsed.orderId,
        ...(userId
          ? { userId }
          : parsed.action === 'refund' && parsed.token
            ? { guestToken: parsed.token }
            : { id: '__none__' }),
      },
      include: { items: true, updates: { orderBy: { createdAt: 'asc' } } },
    });
    if (!order) throw new ShopError('Order not found.', 404);

    if (parsed.action === 'test-pay') {
      if (!userId) throw new ShopError('Authentication required.', 401);
      if (process.env.MANUAL_ORDERING_ENABLED !== 'true' || Boolean(process.env.PAYMENT_PROVIDER?.trim())) {
        throw new ShopError('Test payment simulation is only available when manual ordering is active without a live payment provider.', 403);
      }
      if (order.status === 'CANCELLED') throw new ShopError('Cancelled orders cannot be paid.', 409);
      if (order.paymentStatus === 'PAID') return json(order);

      const nextStatus = order.status === 'REQUESTED' ? 'CONFIRMED' : order.status;
      const updated = await prisma.$transaction(async tx => {
        await tx.flowerOrder.update({
          where: { id: order.id },
          data: { paymentStatus: 'PAID', status: nextStatus },
        });
        await tx.flowerOrderUpdate.create({
          data: {
            orderId: order.id,
            status: nextStatus,
            message: 'Payment confirmed (Test Mode). Your bouquet order is now confirmed and queued for preparation.',
          },
        });
        return tx.flowerOrder.findUniqueOrThrow({
          where: { id: order.id },
          include: { items: true, updates: { orderBy: { createdAt: 'asc' } } },
        });
      });
      emitShopEvent({ type: 'order_updated', orderId: updated.id, userId: updated.userId || '', status: updated.status, paymentStatus: updated.paymentStatus });
      void notifyOrderPaid(updated);
      return json(updated);
    }

    if (order.status !== 'DELIVERED' && order.paymentStatus !== 'PAID') {
      throw new ShopError('Refund or issue claims are available once an order is paid or delivered.', 409);
    }
    const updated = await prisma.$transaction(async tx => {
      await tx.flowerOrderUpdate.create({
        data: {
          orderId: order.id,
          status: order.status,
          message: `Refund / issue claim submitted: ${parsed.reason}`,
        },
      });
      return tx.flowerOrder.findUniqueOrThrow({
        where: { id: order.id },
        include: { items: true, updates: { orderBy: { createdAt: 'asc' } } },
      });
    });
    emitShopEvent({ type: 'order_updated', orderId: updated.id, userId: updated.userId || '', status: updated.status, paymentStatus: updated.paymentStatus });
    void notifyRefundRequested(updated, parsed.reason);
    return json(updated);
  } catch (error) { return shopError(error); }
}
