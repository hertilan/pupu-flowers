import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { json, shopError, ShopError } from '@/lib/flowers/http';
import { calculateDiscount } from '@/lib/flowers/validation';
import { money } from '@/lib/flowers/types';

const promoCheckSchema = z.object({
  code: z.string().trim().min(1).max(40).transform(v => v.toUpperCase()),
  subtotal: z.number().int().min(0).max(100000000),
}).strict();

export async function POST(request: NextRequest) {
  try {
    const { code, subtotal } = promoCheckSchema.parse(await request.json());
    const promo = await prisma.flowerPromotion.findUnique({ where: { code } });

    if (!promo || !promo.active) {
      throw new ShopError('Promo code not found or inactive.', 404);
    }
    if (promo.expiresAt && promo.expiresAt < new Date()) {
      throw new ShopError('This promo code has expired.', 400);
    }
    if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
      throw new ShopError('This promo code has reached its usage limit.', 409);
    }
    if (subtotal < promo.minOrderAmount) {
      throw new ShopError(`Minimum flower subtotal of ${money(promo.minOrderAmount)} required.`, 400);
    }

    const discountAmount = calculateDiscount(subtotal, promo);
    return json({
      valid: true,
      code: promo.code,
      type: promo.type,
      value: promo.value,
      discountAmount,
    });
  } catch (error) {
    return shopError(error);
  }
}
