import { createHash, randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { orderSchema, parseRequired, calculateDiscount, calculateTotal, canTransition, type OrderStatus } from './validation';
import { ShopError } from './http';
import { getActivePaymentProvider } from './payments/service';
import { emitShopEvent } from './events';
import { notifyOrderCreated, notifyOrderStatusChanged } from './notifications';

export async function createOrder(userId: string | null, input: unknown) {
  const values = parseRequired(orderSchema, input);
  const onlineConfigured = getActivePaymentProvider().isConfigured();
  const manualEnabled = process.env.MANUAL_ORDERING_ENABLED === 'true';
  if (values.paymentMethod === 'MANUAL' && !manualEnabled) {
    throw new ShopError('Ordering is not available yet. Please contact us about your flowers.', 503);
  }
  if (values.paymentMethod !== 'MANUAL' && !onlineConfigured && !manualEnabled) {
    throw new ShopError('Online payments are not configured. No payment has been taken.', 503);
  }
  const { requestKey, items, zoneId, promoCode, ...details } = values;
  const requestHash = createHash('sha256').update(JSON.stringify({ ...details, zoneId, promoCode, items: [...items].sort((a,b) => a.productId.localeCompare(b.productId)) })).digest('hex');
  const existing = await prisma.flowerOrder.findFirst({
    where: { requestKey, ...(userId ? { userId } : { userId: null }) },
    include: { items: true, updates: true },
  });
  if (existing) {
    if (existing.requestHash !== requestHash) throw new ShopError('This request key has already been used for a different order.', 409);
    return existing;
  }
  const guestToken = userId ? null : randomBytes(16).toString('hex');
  return prisma.$transaction(async tx => {
    const zone = await tx.deliveryZone.findFirst({ where: { id: zoneId, active: true } });
    if (!zone) throw new ShopError('Choose an available delivery zone.');
    const snapshots: { productId: string; name: string; price: number; quantity: number }[] = [];
    const stockSnapshots: { id: string; stock: number; madeToOrder: boolean }[] = [];
    // Stable lock ordering avoids deadlocks across baskets. Conditional decrements prevent overselling.
    for (const item of [...items].sort((a,b) => a.productId.localeCompare(b.productId))) {
      const product = await tx.flowerProduct.findFirst({ where: { id: item.productId, active: true } });
      if (!product) throw new ShopError('A selected product is no longer available.', 409);
      if (!product.madeToOrder) {
        const changed = await tx.flowerProduct.updateMany({ where: { id: product.id, active: true, price: product.price, stock: { gte: item.quantity } }, data: { stock: { decrement: item.quantity } } });
        if (changed.count !== 1) throw new ShopError(`${product.name} no longer has the requested stock.`, 409);
        stockSnapshots.push({ id: product.id, stock: product.stock - item.quantity, madeToOrder: false });
      }
      snapshots.push({ productId: product.id, name: product.name, price: product.price, quantity: item.quantity });
    }

    const rawSubtotal = snapshots.reduce((sum, s) => sum + s.price * s.quantity, 0);
    let discountAmount = 0;
    let appliedPromo = '';

    if (promoCode) {
      const promo = await tx.flowerPromotion.findUnique({ where: { code: promoCode } });
      if (!promo || !promo.active) throw new ShopError('Promo code is invalid or inactive.', 400);
      if (promo.expiresAt && promo.expiresAt < new Date()) throw new ShopError('This promo code has expired.', 400);
      if (rawSubtotal < promo.minOrderAmount) {
        throw new ShopError(`Promo code requires a minimum flower subtotal of RWF ${promo.minOrderAmount.toLocaleString('en-RW')}.`, 400);
      }
      const promoUpdate = await tx.flowerPromotion.updateMany({
        where: {
          id: promo.id,
          active: true,
          ...(promo.maxUses !== null ? { usedCount: { lt: promo.maxUses } } : {}),
        },
        data: { usedCount: { increment: 1 } },
      });
      if (promoUpdate.count !== 1) throw new ShopError('This promo code has reached its usage limit.', 409);
      discountAmount = calculateDiscount(rawSubtotal, promo);
      appliedPromo = promo.code;
    }

    const created = await tx.flowerOrder.create({ data: {
      ...(userId ? { userId } : {}),
      ...(guestToken ? { guestToken } : {}),
      requestKey, requestHash, ...details, zoneName: zone.name,
      promoCode: appliedPromo, discountAmount,
      ...calculateTotal(snapshots, zone.charge, discountAmount), items: { create: snapshots },
      updates: { create: { status: 'REQUESTED', message: 'Order request received. Payment and delivery require confirmation.' } },
    }, include: { items: true, updates: true } });
    return { created, stockSnapshots };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).then(({ created, stockSnapshots }) => {
    for (const s of stockSnapshots) {
      emitShopEvent({ type: 'stock_updated', productId: s.id, stock: s.stock, madeToOrder: s.madeToOrder });
    }
    emitShopEvent({ type: 'order_updated', orderId: created.id, userId: created.userId || '', status: created.status, paymentStatus: created.paymentStatus });
    void notifyOrderCreated(created);
    return created;
  });
}

export async function changeOrderStatus(id: string, status: OrderStatus, message: string) {
  return prisma.$transaction(async tx => {
    const order = await tx.flowerOrder.findUnique({ where: { id }, include: { items: true } });
    if (!order) throw new ShopError('Order not found.', 404);
    if (!canTransition(order.status, status)) throw new ShopError('This status transition is not allowed.', 409);
    const changed = await tx.flowerOrder.updateMany({ where: { id, status: order.status }, data: { status } });
    if (changed.count !== 1) throw new ShopError('Order changed. Refresh and retry.', 409);
    if (status === 'CANCELLED') {
      for (const item of order.items) {
        const updatedProd = await tx.flowerProduct.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } }, select: { id: true, stock: true, madeToOrder: true } });
        emitShopEvent({ type: 'stock_updated', productId: updatedProd.id, stock: updatedProd.stock, madeToOrder: updatedProd.madeToOrder });
      }
    }
    await tx.flowerOrderUpdate.create({ data: { orderId: id, status, message } });
    const updatedOrder = await tx.flowerOrder.findUnique({ where: { id }, include: { items: true, updates: { orderBy: { createdAt: 'asc' } } } });
    if (updatedOrder) {
      emitShopEvent({ type: 'order_updated', orderId: updatedOrder.id, userId: updatedOrder.userId || '', status: updatedOrder.status, paymentStatus: updatedOrder.paymentStatus });
      void notifyOrderStatusChanged(updatedOrder, status, message);
    }
    return updatedOrder;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
