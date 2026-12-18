import { NextRequest } from 'next/server';
import { json, shopError } from '@/lib/flowers/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { processPaymentWebhook } from '@/lib/flowers/payments/service';

type Context = { params: Promise<{ provider: string }> };

export async function POST(request: NextRequest, context: Context) {
  try {
    const limited = checkRateLimit(request, 'shop:payments:webhook', 120, 60_000);
    if (limited) return limited;

    const { provider } = await context.params;
    const rawBody = await request.text();
    const signature =
      request.headers.get('x-webhook-signature') ||
      request.headers.get('x-signature') ||
      request.headers.get('x-xentripay-signature');

    const result = await processPaymentWebhook(provider, rawBody, signature);
    return json(result);
  } catch (error) {
    return shopError(error);
  }
}
