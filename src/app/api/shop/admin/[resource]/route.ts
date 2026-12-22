import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth-middleware';
import { json, shopError, ShopError } from '@/lib/flowers/http';
import {
  productSchema,
  zoneSchema,
  articleSchema,
  galleryItemSchema,
  promotionSchema,
  parseRequired,
} from '@/lib/flowers/validation';
import { changeOrderStatus } from '@/lib/flowers/orders';
import { emitShopEvent } from '@/lib/flowers/events';
import { notifyBookingStatusChanged } from '@/lib/flowers/notifications';

type Context = { params: Promise<{ resource: string }> };

export async function GET(request: NextRequest, context: Context) {
  try {
    const auth = await requireAdmin(request);
    if (auth.error) return auth.error;
    const { resource } = await context.params;

    if (resource === 'products') return json(await prisma.flowerProduct.findMany({ orderBy: { name: 'asc' } }));
    if (resource === 'zones') return json(await prisma.deliveryZone.findMany({ orderBy: { name: 'asc' } }));
    if (resource === 'orders') {
      return json(
        await prisma.flowerOrder.findMany({
          include: { items: true, updates: true, payments: { orderBy: { createdAt: 'desc' }, take: 5 } },
          take: 300,
          orderBy: { createdAt: 'desc' },
        }),
      );
    }
    if (resource === 'bookings') return json(await prisma.flowerBooking.findMany({ take: 200, orderBy: { createdAt: 'desc' } }));
    if (resource === 'reviews') return json(await prisma.flowerReview.findMany({ take: 200, orderBy: { createdAt: 'desc' } }));
    if (resource === 'subscriptions') return json(await prisma.flowerSubscription.findMany({ take: 500, orderBy: { createdAt: 'desc' } }));
    if (resource === 'articles') return json(await prisma.flowerArticle.findMany({ orderBy: { createdAt: 'desc' } }));
    if (resource === 'promotions') return json(await prisma.flowerPromotion.findMany({ orderBy: { createdAt: 'desc' } }));
    if (resource === 'gallery') return json(await prisma.flowerGalleryItem.findMany({ orderBy: { createdAt: 'desc' } }));

    if (resource === 'reports') {
      const [paid, requested, stock, bookings, paidOrdersList, allProducts] = await Promise.all([
        prisma.flowerOrder.aggregate({
          where: { paymentStatus: 'PAID', status: { not: 'CANCELLED' } },
          _sum: { total: true },
          _count: true,
        }),
        prisma.flowerOrder.count({ where: { status: 'REQUESTED' } }),
        prisma.flowerProduct.findMany({
          where: { active: true, madeToOrder: false, stock: { lte: 5 } },
          select: { name: true, stock: true },
        }),
        prisma.flowerBooking.count({ where: { status: 'REQUESTED' } }),
        prisma.flowerOrder.findMany({
          where: { status: { not: 'CANCELLED' } },
          include: { items: true },
          orderBy: { createdAt: 'desc' },
          take: 500,
        }),
        prisma.flowerProduct.findMany({ select: { id: true, occasions: true } }),
      ]);

      const zoneMap = new Map<string, { zone: string; orders: number; revenue: number }>();
      const methodMap = new Map<string, { method: string; orders: number; revenue: number }>();
      const productMap = new Map<string, { name: string; quantity: number; revenue: number }>();
      const occasionMap = new Map<string, number>();
      const monthMap = new Map<string, { month: string; orders: number; revenue: number }>();
      const productOccasions = new Map(allProducts.map(p => [p.id, Array.isArray(p.occasions) ? (p.occasions as string[]) : []]));

      for (const o of paidOrdersList) {
        const isPaid = o.paymentStatus === 'PAID';
        const rev = isPaid ? o.total : 0;

        const z = zoneMap.get(o.zoneName) ?? { zone: o.zoneName, orders: 0, revenue: 0 };
        z.orders += 1;
        z.revenue += rev;
        zoneMap.set(o.zoneName, z);

        const m = methodMap.get(o.paymentMethod) ?? { method: o.paymentMethod, orders: 0, revenue: 0 };
        m.orders += 1;
        m.revenue += rev;
        methodMap.set(o.paymentMethod, m);

        const monthKey = o.createdAt.toISOString().slice(0, 7);
        const mo = monthMap.get(monthKey) ?? { month: monthKey, orders: 0, revenue: 0 };
        mo.orders += 1;
        mo.revenue += rev;
        monthMap.set(monthKey, mo);

        for (const item of o.items) {
          const p = productMap.get(item.name) ?? { name: item.name, quantity: 0, revenue: 0 };
          p.quantity += item.quantity;
          if (isPaid) p.revenue += item.price * item.quantity;
          productMap.set(item.name, p);

          for (const occ of productOccasions.get(item.productId) || []) {
            occasionMap.set(occ, (occasionMap.get(occ) || 0) + item.quantity);
          }
        }
      }

      return json({
        paidRevenue: paid._sum.total || 0,
        paidOrders: paid._count,
        requestedOrders: requested,
        pendingBookings: bookings,
        lowStock: stock,
        byZone: [...zoneMap.values()].sort((a, b) => b.revenue - a.revenue),
        byPaymentMethod: [...methodMap.values()].sort((a, b) => b.orders - a.orders),
        topProducts: [...productMap.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 10),
        topOccasions: [...occasionMap.entries()].map(([occasion, count]) => ({ occasion, count })).sort((a, b) => b.count - a.count).slice(0, 10),
        monthlyRevenue: [...monthMap.values()].sort((a, b) => b.month.localeCompare(a.month)).slice(0, 6),
      });
    }

    throw new ShopError('Not found', 404);
  } catch (error) {
    return shopError(error);
  }
}

export async function POST(request: NextRequest, context: Context) {
  try {
    const auth = await requireAdmin(request);
    if (auth.error) return auth.error;
    const { resource } = await context.params;
    const body = await request.json();
    const envelope = z.object({ id: z.string().min(1).max(100).optional(), data: z.unknown() }).strict().parse(body);
    const { id } = envelope;

    if (resource === 'products') {
      const data = parseRequired(productSchema, envelope.data);
      if (id) throw new ShopError('Use the inventory adjustment or product update action for an existing product.');
      const created = await prisma.flowerProduct.create({ data });
      emitShopEvent({ type: 'stock_updated', productId: created.id, stock: created.stock, madeToOrder: created.madeToOrder });
      return json(created, 201);
    }
    if (resource === 'zones') {
      const data = parseRequired(zoneSchema, envelope.data);
      return json(id ? await prisma.deliveryZone.update({ where: { id }, data }) : await prisma.deliveryZone.create({ data }));
    }
    if (resource === 'articles') {
      const data = parseRequired(articleSchema, envelope.data);
      return json(id ? await prisma.flowerArticle.update({ where: { id }, data }) : await prisma.flowerArticle.create({ data }));
    }
    if (resource === 'promotions') {
      const parsed = parseRequired(promotionSchema, envelope.data);
      const data = {
        code: parsed.code,
        type: parsed.type,
        value: parsed.value,
        minOrderAmount: parsed.minOrderAmount,
        maxUses: parsed.maxUses ?? null,
        expiresAt: parsed.expiresAt ? new Date(parsed.expiresAt) : null,
        active: parsed.active,
      };
      return json(id ? await prisma.flowerPromotion.update({ where: { id }, data }) : await prisma.flowerPromotion.create({ data }));
    }
    if (resource === 'gallery') {
      const data = parseRequired(galleryItemSchema, envelope.data);
      return json(id ? await prisma.flowerGalleryItem.update({ where: { id }, data }) : await prisma.flowerGalleryItem.create({ data }));
    }

    if (!id) throw new ShopError('Record ID is required.');
    if (resource === 'inventory') {
      const { delta } = z.object({ delta: z.number().int().min(-100000).max(100000) }).strict().parse(envelope.data);
      const changed = await prisma.flowerProduct.updateMany({ where: { id, stock: { gte: Math.max(0, -delta) } }, data: { stock: { increment: delta } } });
      if (!changed.count) throw new ShopError('Insufficient stock or product not found.', 409);
      const updated = await prisma.flowerProduct.findUnique({ where: { id }, select: { id: true, stock: true, madeToOrder: true } });
      if (updated) {
        emitShopEvent({ type: 'stock_updated', productId: updated.id, stock: updated.stock, madeToOrder: updated.madeToOrder });
      }
      return json({ success: true });
    }
    if (resource === 'product-details') {
      const data = productSchema.omit({ stock: true }).parse(envelope.data);
      const updated = await prisma.flowerProduct.update({ where: { id }, data });
      emitShopEvent({ type: 'stock_updated', productId: updated.id, stock: updated.stock, madeToOrder: updated.madeToOrder });
      return json(updated);
    }
    if (resource === 'orders') {
      const data = z.object({
        status: z.enum(['REQUESTED', 'CONFIRMED', 'PREPARING', 'DISPATCHED', 'DELIVERED', 'CANCELLED']).optional(),
        message: z.string().trim().min(3).max(500).optional(),
        paymentStatus: z.enum(['UNPAID', 'PENDING', 'PAID', 'FAILED', 'REFUNDED']).optional(),
      }).strict().parse(envelope.data);

      let latest = null;
      if (data.paymentStatus) {
        const existing = await prisma.flowerOrder.findUnique({ where: { id }, select: { id: true, status: true, userId: true } });
        if (!existing) throw new ShopError('Order not found.', 404);
        await prisma.flowerOrder.update({ where: { id }, data: { paymentStatus: data.paymentStatus } });
        await prisma.flowerOrderUpdate.create({
          data: {
            orderId: id,
            status: existing.status,
            message: data.message || `Payment status updated to ${data.paymentStatus}.`,
          },
        });
        latest = await prisma.flowerOrder.findUnique({ where: { id }, include: { items: true, updates: { orderBy: { createdAt: 'asc' } } } });
        if (latest) {
          emitShopEvent({ type: 'order_updated', orderId: latest.id, userId: latest.userId, status: latest.status, paymentStatus: latest.paymentStatus });
        }
      }
      if (data.status) {
        if (!data.message) throw new ShopError('A customer-visible update note is required.');
        latest = await changeOrderStatus(id, data.status, data.message);
      }
      if (!data.status && !data.paymentStatus) throw new ShopError('Select a status or payment status update.');
      return json(latest);
    }
    if (resource === 'bookings') {
      const data = z.object({ status: z.enum(['REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED']) }).strict().parse(envelope.data);
      const updated = await prisma.flowerBooking.update({ where: { id }, data });
      void notifyBookingStatusChanged(updated);
      return json(updated);
    }
    if (resource === 'reviews') {
      const data = z.object({ approved: z.boolean() }).strict().parse(envelope.data);
      return json(await prisma.flowerReview.update({ where: { id }, data }));
    }

    throw new ShopError('Not found', 404);
  } catch (error) {
    return shopError(error);
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  try {
    const auth = await requireAdmin(request);
    if (auth.error) return auth.error;
    const { resource } = await context.params;
    const body = await request.json().catch(() => ({}));
    const id = String(request.nextUrl.searchParams.get('id') || (body as { id?: string })?.id || '').trim();
    if (!id) throw new ShopError('Record ID is required.', 400);

    if (resource === 'products') {
      const orderRefs = await prisma.flowerOrderItem.count({ where: { productId: id } });
      if (orderRefs > 0) {
        await prisma.flowerProduct.update({ where: { id }, data: { active: false } });
        emitShopEvent({ type: 'stock_updated', productId: id, stock: 0, madeToOrder: false });
        return json({ archived: true, message: 'Product has existing orders and was archived (unpublished).' });
      }
      await prisma.flowerProduct.delete({ where: { id } });
      emitShopEvent({ type: 'stock_updated', productId: id, stock: 0, madeToOrder: false });
      return json({ deleted: true });
    }
    if (resource === 'orders') {
      await prisma.flowerOrder.delete({ where: { id } });
      return json({ deleted: true });
    }
    if (resource === 'zones') {
      await prisma.deliveryZone.delete({ where: { id } });
      return json({ deleted: true });
    }
    if (resource === 'promotions') {
      await prisma.flowerPromotion.delete({ where: { id } });
      return json({ deleted: true });
    }
    if (resource === 'gallery') {
      await prisma.flowerGalleryItem.delete({ where: { id } });
      return json({ deleted: true });
    }
    if (resource === 'articles') {
      await prisma.flowerArticle.delete({ where: { id } });
      return json({ deleted: true });
    }
    if (resource === 'bookings') {
      await prisma.flowerBooking.delete({ where: { id } });
      return json({ deleted: true });
    }
    if (resource === 'reviews') {
      await prisma.flowerReview.delete({ where: { id } });
      return json({ deleted: true });
    }
    if (resource === 'subscriptions') {
      await prisma.flowerSubscription.delete({ where: { id } });
      return json({ deleted: true });
    }

    throw new ShopError('Not found', 404);
  } catch (error) {
    return shopError(error);
  }
}
