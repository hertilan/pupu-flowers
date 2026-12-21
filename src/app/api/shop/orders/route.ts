import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth-middleware';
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
    const auth = await requireAuth(request); if (auth.error) return auth.error;
    return json(await createOrder(auth.payload.userId, await request.json()), 201);
  } catch (error) { return shopError(error); }
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request); if (auth.error) return auth.error;
    const orderId = request.nextUrl.searchParams.get('id')?.trim();
    if (orderId) {
      const order = await prisma.flowerOrder.findFirst({
        where: { id: orderId, userId: auth.payload.userId },
        include: { items: true, updates: { orderBy: { createdAt: 'asc' } } },
      });
      if (!order) throw new ShopError('Order not found.', 404);
      return json(order);
    }
    return json(await prisma.flowerOrder.findMany({ where: { userId: auth.payload.userId }, include: { items: true, updates: { orderBy: { createdAt: 'asc' } } }, orderBy: { createdAt: 'desc' }, take: 100 }));
  } catch (error) { return shopError(error); }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuth(request); if (auth.error) return auth.error;
    const body = await request.json();
    const parsed = z.discriminatedUnion('action', [
      z.object({ action: z.literal('test-pay'), orderId: z.string().min(1) }),
      z.object({ action: z.literal('refund'), orderId: z.string().min(1), reason: z.string().trim().min(5).max(500) }),
    ]).parse(body);

    const order = await prisma.flowerOrder.findFirst({
      where: { id: parsed.orderId, userId: auth.payload.userId },
      include: { items: true, updates: { orderBy: { createdAt: 'asc' } } },
    });
    if (!order) throw new ShopError('Order not found.', 404);

    if (parsed.action === 'test-pay') {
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
      emitShopEvent({ type: 'order_updated', orderId: updated.id, userId: updated.userId, status: updated.status, paymentStatus: updated.paymentStatus });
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
    emitShopEvent({ type: 'order_updated', orderId: updated.id, userId: updated.userId, status: updated.status, paymentStatus: updated.paymentStatus });
    void notifyRefundRequested(updated, parsed.reason);
    return json(updated);
  } catch (error) { return shopError(error); }
}
