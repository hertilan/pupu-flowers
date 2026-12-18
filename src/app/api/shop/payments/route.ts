import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth-middleware';
import { json, shopError, ShopError } from '@/lib/flowers/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { getOrderPaymentStatus, getActivePaymentProvider, initiateOrderPayment } from '@/lib/flowers/payments/service';

const initiateSchema = z.object({
  orderId: z.string().min(1).max(100),
  method: z.enum(['MOMO', 'AIRTEL', 'CARD']),
  idempotencyKey: z.string().uuid(),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,25}$/).optional(),
}).strict();

export async function POST(request: NextRequest) {
  try {
    const limited = checkRateLimit(request, 'shop:payments', 20, 10 * 60_000);
    if (limited) return limited;

    if (!getActivePaymentProvider().isConfigured()) {
      return json({ error: 'Online payments are not configured. No payment has been taken.' }, 503);
    }

    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    const input = initiateSchema.parse(await request.json());
    const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
    const callbackUrl = `${origin.replace(/\/$/, '')}/api/shop/payments/webhook/${process.env.PAYMENT_PROVIDER || 'xentripay'}`;

    const result = await initiateOrderPayment(
      auth.payload.userId,
      {
        orderId: input.orderId,
        method: input.method,
        idempotencyKey: input.idempotencyKey,
        phone: input.phone,
      },
      callbackUrl,
    );
    return json(result, 201);
  } catch (error) {
    return shopError(error);
  }
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    const orderId = request.nextUrl.searchParams.get('orderId') || '';
    if (!orderId) throw new ShopError('orderId query parameter is required.', 400);

    return json(await getOrderPaymentStatus(auth.payload.userId, orderId));
  } catch (error) {
    return shopError(error);
  }
}
