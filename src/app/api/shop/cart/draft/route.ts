import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { json, shopError } from '@/lib/flowers/http';
import { checkoutDraftSchema, getOrCreateCart, setCartCookie } from '@/lib/flowers/cart';

export async function PATCH(request: NextRequest) {
  try {
    const draft = checkoutDraftSchema.parse(await request.json());
    const { cart, newCartToken } = await getOrCreateCart(request);

    await prisma.flowerCart.update({
      where: { id: cart.id },
      data: { draft },
    });

    const response = json({ ok: true, draft });
    if (newCartToken) setCartCookie(response, newCartToken);
    return response;
  } catch (error) {
    return shopError(error);
  }
}
