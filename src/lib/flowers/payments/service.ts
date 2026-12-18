import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { ShopError } from '../http';
import { emitShopEvent } from '../events';
import { getUnconfiguredProvider, type PaymentMethod, type PaymentProvider } from './provider';
import { xentripayProvider } from './xentripay';

const PROVIDERS: Record<string, PaymentProvider> = {
  xentripay: xentripayProvider,
};

export function getActivePaymentProvider(): PaymentProvider {
  const configuredName = (process.env.PAYMENT_PROVIDER || '').trim().toLowerCase();
  if (!configuredName) return getUnconfiguredProvider();
  const provider = PROVIDERS[configuredName];
  if (!provider || !provider.isConfigured()) return getUnconfiguredProvider();
  return provider;
}

export function getPaymentProviderByName(name: string): PaymentProvider | null {
  const provider = PROVIDERS[name.trim().toLowerCase()];
  if (!provider || !provider.isConfigured()) return null;
  return provider;
}

export async function initiateOrderPayment(
  userId: string,
  input: { orderId: string; method: PaymentMethod; idempotencyKey: string; phone?: string },
  callbackUrl: string,
) {
  const provider = getActivePaymentProvider();
  if (!provider.isConfigured()) {
    throw new ShopError('Online payments are not configured. No payment has been taken.', 503);
  }

  const order = await prisma.flowerOrder.findFirst({
    where: { id: input.orderId, userId },
  });
  if (!order) throw new ShopError('Order not found.', 404);
  if (order.status === 'CANCELLED') throw new ShopError('Cancelled orders cannot be paid.', 409);
  if (order.paymentStatus === 'PAID') throw new ShopError('This order has already been paid.', 409);

  const existing = await prisma.flowerPayment.findUnique({
    where: { orderId_idempotencyKey: { orderId: order.id, idempotencyKey: input.idempotencyKey } },
  });
  if (existing) {
    return {
      paymentId: existing.id,
      orderId: order.id,
      status: existing.status,
      providerRef: existing.providerRef,
      amount: existing.amount,
    };
  }

  const initiated = await provider.initiate({
    orderId: order.id,
    amount: order.total,
    currency: 'RWF',
    method: input.method,
    email: order.email,
    phone: input.phone || order.phone,
    idempotencyKey: input.idempotencyKey,
    callbackUrl,
  });

  const payment = await prisma.$transaction(async tx => {
    const created = await tx.flowerPayment.create({
      data: {
        orderId: order.id,
        provider: provider.name,
        method: input.method,
        amount: order.total,
        currency: 'RWF',
        status: initiated.status,
        idempotencyKey: input.idempotencyKey,
        providerRef: initiated.providerRef,
        phone: input.phone || order.phone,
        rawResponse: (initiated.raw ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
    if (order.paymentStatus === 'UNPAID' || order.paymentStatus === 'FAILED') {
      await tx.flowerOrder.update({
        where: { id: order.id },
        data: { paymentStatus: 'PENDING', paymentMethod: input.method },
      });
    }
    return created;
  });

  return {
    paymentId: payment.id,
    orderId: order.id,
    status: payment.status,
    providerRef: payment.providerRef,
    amount: payment.amount,
    redirectUrl: initiated.redirectUrl,
    instructions: initiated.instructions,
  };
}

export async function verifyAndSettlePayment(providerRef: string) {
  const payment = await prisma.flowerPayment.findUnique({
    where: { providerRef },
    include: { order: true },
  });
  if (!payment) throw new ShopError('Payment transaction not found.', 404);
  if (payment.status === 'PAID') return payment;

  const provider = getPaymentProviderByName(payment.provider);
  if (!provider) throw new ShopError('Payment provider is unavailable.', 503);

  const verified = await provider.verify(providerRef);
  if (verified.status === 'PENDING') return payment;

  return prisma.$transaction(async tx => {
    const current = await tx.flowerPayment.findUnique({
      where: { id: payment.id },
      include: { order: true },
    });
    if (!current || current.status === 'PAID') return current;

    const updatedPayment = await tx.flowerPayment.update({
      where: { id: current.id },
      data: {
        status: verified.status,
        failureReason: verified.failureReason || '',
        rawResponse: (verified.raw ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });

    if (verified.status === 'PAID') {
      const nextStatus = current.order.status === 'REQUESTED' ? 'CONFIRMED' : current.order.status;
      await tx.flowerOrder.update({
        where: { id: current.orderId },
        data: { paymentStatus: 'PAID', status: nextStatus },
      });
      await tx.flowerOrderUpdate.create({
        data: {
          orderId: current.orderId,
          status: nextStatus,
          message: `Payment of RWF ${current.amount.toLocaleString('en-RW')} confirmed via ${current.method}.`,
        },
      });
      // Clear user's cart only after server-verified payment confirmation.
      const userCart = await tx.flowerCart.findUnique({ where: { userId: current.order.userId } });
      if (userCart) {
        await tx.flowerCartItem.deleteMany({ where: { cartId: userCart.id } });
      }
      emitShopEvent({ type: 'order_updated', orderId: current.orderId, userId: current.order.userId, status: nextStatus, paymentStatus: 'PAID' });
    } else if (verified.status === 'FAILED') {
      await tx.flowerOrder.update({
        where: { id: current.orderId },
        data: { paymentStatus: 'FAILED' },
      });
      emitShopEvent({ type: 'order_updated', orderId: current.orderId, userId: current.order.userId, status: current.order.status, paymentStatus: 'FAILED' });
    }

    return updatedPayment;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function processPaymentWebhook(
  providerName: string,
  rawBody: string,
  signatureHeader: string | null,
) {
  const provider = getPaymentProviderByName(providerName);
  if (!provider) throw new ShopError('Payment provider not configured.', 503);

  if (!provider.verifyWebhookSignature(rawBody, signatureHeader)) {
    throw new ShopError('Invalid webhook signature.', 401);
  }

  const { eventId, providerRef } = provider.parseWebhook(rawBody);
  const payloadHash = createHash('sha256').update(rawBody).digest('hex');

  const existingEvent = await prisma.flowerPaymentWebhookEvent.findUnique({
    where: { provider_eventId: { provider: provider.name, eventId } },
  });
  if (existingEvent) {
    return { duplicate: true, eventId };
  }

  await prisma.flowerPaymentWebhookEvent.create({
    data: { provider: provider.name, eventId, payloadHash },
  });

  const settled = await verifyAndSettlePayment(providerRef);
  return { duplicate: false, eventId, status: settled?.status || 'PENDING' };
}

export async function getOrderPaymentStatus(userId: string, orderId: string) {
  const order = await prisma.flowerOrder.findFirst({
    where: { id: orderId, userId },
    include: { payments: { orderBy: { createdAt: 'desc' }, take: 5 } },
  });
  if (!order) throw new ShopError('Order not found.', 404);

  const latest = order.payments[0];
  if (latest && latest.status === 'PENDING' && latest.providerRef && getPaymentProviderByName(latest.provider)) {
    await verifyAndSettlePayment(latest.providerRef).catch(() => undefined);
    const refreshed = await prisma.flowerOrder.findFirst({
      where: { id: orderId, userId },
      include: { payments: { orderBy: { createdAt: 'desc' }, take: 5 } },
    });
    if (refreshed) {
      return {
        orderId: refreshed.id,
        orderStatus: refreshed.status,
        paymentStatus: refreshed.paymentStatus,
        paymentMethod: refreshed.paymentMethod,
        total: refreshed.total,
        latestPayment: refreshed.payments[0] || null,
      };
    }
  }

  return {
    orderId: order.id,
    orderStatus: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    total: order.total,
    latestPayment: latest || null,
  };
}
