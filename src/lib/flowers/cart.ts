import { randomBytes } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/jwt';
import type { CartLine, PresentationChoice, WrapChoice } from './types';

export const CART_COOKIE_NAME = 'pupu_cart';
export const CART_TTL_DAYS = 30;
const CART_TTL_MS = CART_TTL_DAYS * 24 * 60 * 60 * 1000;

export const wrapSchema = z.enum(['ivory', 'blush']);
export const presentationSchema = z.enum(['signature', 'gift-boxed']);

export const cartMutationSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('add'),
    productId: z.string().min(1).max(100),
    quantity: z.number().int().min(1).max(20).default(1),
    wrap: wrapSchema.optional(),
    presentation: presentationSchema.optional(),
  }).strict(),
  z.object({
    action: z.literal('set'),
    productId: z.string().min(1).max(100),
    quantity: z.number().int().min(0).max(20),
    wrap: wrapSchema.optional(),
    presentation: presentationSchema.optional(),
  }).strict(),
  z.object({
    action: z.literal('remove'),
    productId: z.string().min(1).max(100),
  }).strict(),
  z.object({
    action: z.literal('clear'),
  }).strict(),
  z.object({
    action: z.literal('sync'),
    items: z.array(z.object({
      productId: z.string().min(1).max(100),
      quantity: z.number().int().min(1).max(20),
      wrap: wrapSchema.optional(),
      presentation: presentationSchema.optional(),
    }).strict()).max(30),
  }).strict(),
]);

/** Non-sensitive checkout draft schema. Rejects any unknown/payment keys via .strict(). */
export const checkoutDraftSchema = z.object({
  recipientMode: z.enum(['gift', 'self']).optional(),
  buyerName: z.string().max(100).optional(),
  email: z.string().max(254).optional(),
  phone: z.string().max(30).optional(),
  recipientName: z.string().max(100).optional(),
  recipientPhone: z.string().max(30).optional(),
  address: z.string().max(200).optional(),
  district: z.string().max(80).optional(),
  sector: z.string().max(80).optional(),
  deliveryNotes: z.string().max(80).optional(),
  zoneId: z.string().max(100).optional(),
  deliveryDate: z.string().max(20).optional(),
  deliveryTime: z.string().max(60).optional(),
  promoCode: z.string().max(40).optional(),
  gift: z.string().max(200).optional(),
}).strict();

export type CheckoutDraft = z.infer<typeof checkoutDraftSchema>;

export type SerializedCart = {
  items: CartLine[];
  subtotal: number;
  count: number;
  draft: CheckoutDraft | null;
};

type RawCartItemWithProduct = {
  productId: string;
  quantity: number;
  wrap: string;
  presentation: string;
  product: {
    id: string;
    price: number;
    stock: number;
    madeToOrder?: boolean;
    active: boolean;
  };
};

export function serializeCartItems(rawItems: RawCartItemWithProduct[]): {
  items: CartLine[];
  subtotal: number;
  count: number;
} {
  const items: CartLine[] = [];
  let subtotal = 0;
  let count = 0;

  for (const row of rawItems) {
    if (!row.product || !row.product.active) continue;
    if (!row.product.madeToOrder && row.product.stock < 1) continue;
    const maxAllowed = row.product.madeToOrder ? 20 : Math.min(20, row.product.stock);
    const clampedQty = Math.min(maxAllowed, Math.max(1, Math.trunc(row.quantity)));
    const line: CartLine = {
      productId: row.productId,
      quantity: clampedQty,
    };
    if (row.wrap === 'ivory' || row.wrap === 'blush') {
      line.wrap = row.wrap as WrapChoice;
    }
    if (row.presentation === 'signature' || row.presentation === 'gift-boxed') {
      line.presentation = row.presentation as PresentationChoice;
    }
    items.push(line);
    subtotal += row.product.price * clampedQty;
    count += clampedQty;
  }

  return { items, subtotal, count };
}

export async function getOptionalUserId(request: NextRequest): Promise<string | null> {
  const cookieToken = request.cookies.get('pupu_session')?.value;
  if (!cookieToken) return null;

  const payload = verifyToken(cookieToken);
  if (!payload) return null;

  const session = await prisma.session.findUnique({
    where: { sessionToken: cookieToken },
    select: {
      userId: true,
      expires: true,
      updatedAt: true,
      user: { select: { isActive: true, lockedUntilReset: true } },
    },
  });

  const idleMinutes = Math.max(5, Number(process.env.SESSION_IDLE_MINUTES) || 30);
  if (
    !session ||
    session.userId !== payload.userId ||
    session.expires < new Date() ||
    session.updatedAt.getTime() < Date.now() - idleMinutes * 60_000 ||
    !session.user.isActive ||
    session.user.lockedUntilReset
  ) {
    return null;
  }

  return session.userId;
}

function isHttpsRequest(request?: NextRequest): boolean {
  if (!request) return process.env.NODE_ENV === 'production';
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  if (proto) return proto === 'https';
  return request.nextUrl?.protocol === 'https:';
}

export function setCartCookie(response: NextResponse, cartToken: string, request?: NextRequest) {
  response.cookies.set(CART_COOKIE_NAME, cartToken, {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: 'lax',
    path: '/',
    maxAge: CART_TTL_DAYS * 86400,
  });
}

export function clearCartCookie(response: NextResponse, request?: NextRequest) {
  response.cookies.set(CART_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function resolveExistingCart(request: NextRequest) {
  const userId = await getOptionalUserId(request);
  if (userId) {
    const userCart = await prisma.flowerCart.findUnique({
      where: { userId },
      include: { items: { include: { product: { select: { id: true, price: true, stock: true, madeToOrder: true, active: true } } } } },
    });
    return { userId, cartToken: null as string | null, cart: userCart };
  }

  const cartToken = request.cookies.get(CART_COOKIE_NAME)?.value || null;
  if (!cartToken) return { userId: null, cartToken: null, cart: null };

  const anonCart = await prisma.flowerCart.findUnique({
    where: { cartToken },
    include: { items: { include: { product: { select: { id: true, price: true, stock: true, active: true } } } } },
  });

  if (anonCart && anonCart.expiresAt < new Date()) {
    await prisma.flowerCart.delete({ where: { id: anonCart.id } }).catch(() => undefined);
    return { userId: null, cartToken: null, cart: null };
  }

  return { userId: null, cartToken, cart: anonCart };
}

export async function getOrCreateCart(request: NextRequest) {
  const resolved = await resolveExistingCart(request);
  const expiresAt = new Date(Date.now() + CART_TTL_MS);

  if (resolved.cart) {
    await prisma.flowerCart.update({ where: { id: resolved.cart.id }, data: { expiresAt } });
    return {
      cart: resolved.cart,
      newCartToken: null as string | null,
      userId: resolved.userId,
    };
  }

  if (resolved.userId) {
    const created = await prisma.flowerCart.create({
      data: { userId: resolved.userId, expiresAt },
      include: { items: { include: { product: { select: { id: true, price: true, stock: true, madeToOrder: true, active: true } } } } },
    });
    return { cart: created, newCartToken: null as string | null, userId: resolved.userId };
  }

  const freshToken = randomBytes(24).toString('hex');
  const created = await prisma.flowerCart.create({
    data: { cartToken: freshToken, expiresAt },
    include: { items: { include: { product: { select: { id: true, price: true, stock: true, active: true } } } } },
  });
  return { cart: created, newCartToken: freshToken, userId: null };
}

export async function loadSerializedCart(cartId: string): Promise<SerializedCart> {
  const cart = await prisma.flowerCart.findUnique({
    where: { id: cartId },
    include: { items: { include: { product: { select: { id: true, price: true, stock: true, active: true } } } } },
  });

  if (!cart) return { items: [], subtotal: 0, count: 0, draft: null };
  const parsedDraft = cart.draft ? checkoutDraftSchema.safeParse(cart.draft) : null;
  const { items, subtotal, count } = serializeCartItems(cart.items);
  return {
    items,
    subtotal,
    count,
    draft: parsedDraft?.success ? parsedDraft.data : null,
  };
}

/**
 * Merges an anonymous cart (by cookie token) into a signed-in user's cart.
 * Quantities are summed and capped at min(20, product.stock); newer anonymous customizations take precedence.
 */
export async function mergeAnonymousCartIntoUser(cartToken: string | undefined, userId: string) {
  if (!cartToken) return;

  await prisma.$transaction(async tx => {
    const anonCart = await tx.flowerCart.findUnique({
      where: { cartToken },
      include: { items: { include: { product: { select: { id: true, stock: true, madeToOrder: true, active: true } } } } },
    });
    if (!anonCart) return;

    const expiresAt = new Date(Date.now() + CART_TTL_MS);
    const userCart = await tx.flowerCart.upsert({
      where: { userId },
      create: { userId, expiresAt, draft: anonCart.draft ?? undefined },
      update: { expiresAt },
      include: { items: true },
    });

    if (!userCart.draft && anonCart.draft) {
      await tx.flowerCart.update({
        where: { id: userCart.id },
        data: { draft: anonCart.draft },
      });
    }

    for (const anonItem of anonCart.items) {
      if (!anonItem.product.active) continue;
      if (!anonItem.product.madeToOrder && anonItem.product.stock < 1) continue;
      const existing = userCart.items.find(i => i.productId === anonItem.productId);
      const maxAllowed = anonItem.product.madeToOrder ? 20 : Math.min(20, anonItem.product.stock);
      const mergedQty = Math.min(maxAllowed, (existing?.quantity || 0) + anonItem.quantity);
      if (mergedQty < 1) continue;

      await tx.flowerCartItem.upsert({
        where: { cartId_productId: { cartId: userCart.id, productId: anonItem.productId } },
        create: {
          cartId: userCart.id,
          productId: anonItem.productId,
          quantity: mergedQty,
          wrap: anonItem.wrap,
          presentation: anonItem.presentation,
        },
        update: {
          quantity: mergedQty,
          wrap: anonItem.wrap || existing?.wrap || '',
          presentation: anonItem.presentation || existing?.presentation || '',
        },
      });
    }

    await tx.flowerCart.delete({ where: { id: anonCart.id } });
  });
}
