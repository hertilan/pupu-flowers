import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { json, shopError, ShopError } from '@/lib/flowers/http';
import {
  cartMutationSchema,
  getOrCreateCart,
  loadSerializedCart,
  resolveExistingCart,
  serializeCartItems,
  checkoutDraftSchema,
  setCartCookie,
} from '@/lib/flowers/cart';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const resolved = await resolveExistingCart(request);
    if (!resolved.cart) {
      return json({ items: [], subtotal: 0, count: 0, draft: null });
    }
    const parsedDraft = resolved.cart.draft ? checkoutDraftSchema.safeParse(resolved.cart.draft) : null;
    const { items, subtotal, count } = serializeCartItems(resolved.cart.items);
    return json({
      items,
      subtotal,
      count,
      draft: parsedDraft?.success ? parsedDraft.data : null,
    });
  } catch (error) {
    return shopError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const payload = cartMutationSchema.parse(await request.json());
    const { cart, newCartToken } = await getOrCreateCart(request);

    if (payload.action === 'clear') {
      await prisma.flowerCartItem.deleteMany({ where: { cartId: cart.id } });
    } else if (payload.action === 'remove') {
      await prisma.flowerCartItem.deleteMany({
        where: { cartId: cart.id, productId: payload.productId },
      });
    } else if (payload.action === 'sync') {
      for (const item of payload.items) {
        const product = await prisma.flowerProduct.findFirst({
          where: { id: item.productId, active: true },
          select: { id: true, stock: true, madeToOrder: true },
        });
        if (!product || (!product.madeToOrder && product.stock < 1)) continue;
        const maxAllowed = product.madeToOrder ? 20 : Math.min(20, product.stock);
        const qty = Math.min(maxAllowed, Math.max(1, item.quantity));
        await prisma.flowerCartItem.upsert({
          where: { cartId_productId: { cartId: cart.id, productId: product.id } },
          create: {
            cartId: cart.id,
            productId: product.id,
            quantity: qty,
            wrap: item.wrap ?? '',
            presentation: item.presentation ?? '',
          },
          update: {
            quantity: qty,
            ...(item.wrap ? { wrap: item.wrap } : {}),
            ...(item.presentation ? { presentation: item.presentation } : {}),
          },
        });
      }
    } else {
      const product = await prisma.flowerProduct.findFirst({
        where: { id: payload.productId, active: true },
        select: { id: true, stock: true, madeToOrder: true },
      });
      if (!product) throw new ShopError('Selected product is not available.', 404);

      if (payload.action === 'set' && payload.quantity === 0) {
        await prisma.flowerCartItem.deleteMany({
          where: { cartId: cart.id, productId: product.id },
        });
      } else {
        if (!product.madeToOrder && product.stock < 1) throw new ShopError('This arrangement is currently sold out.', 409);
        const existing = await prisma.flowerCartItem.findUnique({
          where: { cartId_productId: { cartId: cart.id, productId: product.id } },
        });
        const maxAllowed = product.madeToOrder ? 20 : Math.min(20, product.stock);
        const nextQty =
          payload.action === 'add'
            ? Math.min(maxAllowed, (existing?.quantity || 0) + payload.quantity)
            : Math.min(maxAllowed, payload.quantity);

        await prisma.flowerCartItem.upsert({
          where: { cartId_productId: { cartId: cart.id, productId: product.id } },
          create: {
            cartId: cart.id,
            productId: product.id,
            quantity: nextQty,
            wrap: payload.wrap ?? '',
            presentation: payload.presentation ?? '',
          },
          update: {
            quantity: nextQty,
            ...(payload.wrap ? { wrap: payload.wrap } : {}),
            ...(payload.presentation ? { presentation: payload.presentation } : {}),
          },
        });
      }
    }

    const updated = await loadSerializedCart(cart.id);
    const response = json(updated);
    if (newCartToken) setCartCookie(response, newCartToken, request);
    return response;
  } catch (error) {
    return shopError(error);
  }
}
