import { ShopError } from '../http';
import {
  verifyHmacSha256Signature,
  type InitiatePaymentInput,
  type InitiatePaymentResult,
  type ParsedWebhook,
  type PaymentProvider,
  type VerifyPaymentResult,
} from './provider';

function envConfig() {
  return {
    apiUrl: process.env.XENTRIPAY_API_URL?.replace(/\/$/, '') || '',
    apiKey: process.env.XENTRIPAY_API_KEY || '',
    webhookSecret: process.env.XENTRIPAY_WEBHOOK_SECRET || '',
  };
}

export const xentripayProvider: PaymentProvider = {
  name: 'xentripay',

  isConfigured() {
    const { apiUrl, apiKey, webhookSecret } = envConfig();
    return Boolean(apiUrl && apiKey && webhookSecret);
  },

  async initiate(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    const { apiUrl, apiKey } = envConfig();
    if (!apiUrl || !apiKey) {
      throw new ShopError('XentriPay credentials are not configured.', 503);
    }

    const res = await fetch(`${apiUrl}/payments/initiate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'Idempotency-Key': input.idempotencyKey,
      },
      body: JSON.stringify({
        reference: input.orderId,
        amount: input.amount,
        currency: input.currency,
        channel: input.method,
        customerEmail: input.email,
        customerPhone: input.phone,
        callbackUrl: input.callbackUrl,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ShopError(
        typeof data?.message === 'string' ? data.message : 'Unable to initiate payment with gateway.',
        res.status >= 500 ? 502 : 400,
      );
    }

    const providerRef = String(data?.providerRef || data?.reference || data?.id || '');
    if (!providerRef) {
      throw new ShopError('Payment gateway did not return a transaction reference.', 502);
    }

    return {
      providerRef,
      status: 'PENDING',
      redirectUrl: typeof data?.redirectUrl === 'string' ? data.redirectUrl : undefined,
      instructions: typeof data?.instructions === 'string' ? data.instructions : undefined,
      raw: data,
    };
  },

  async verify(providerRef: string): Promise<VerifyPaymentResult> {
    const { apiUrl, apiKey } = envConfig();
    if (!apiUrl || !apiKey) {
      throw new ShopError('XentriPay credentials are not configured.', 503);
    }

    const res = await fetch(`${apiUrl}/payments/verify/${encodeURIComponent(providerRef)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: 'no-store',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ShopError('Unable to verify payment status with gateway.', 502);
    }

    const rawStatus = String(data?.status || '').toUpperCase();
    const status: VerifyPaymentResult['status'] =
      rawStatus === 'PAID' || rawStatus === 'SUCCESS' || rawStatus === 'COMPLETED'
        ? 'PAID'
        : rawStatus === 'FAILED' || rawStatus === 'CANCELLED' || rawStatus === 'EXPIRED'
          ? 'FAILED'
          : 'PENDING';

    return {
      status,
      failureReason: typeof data?.failureReason === 'string' ? data.failureReason : undefined,
      raw: data,
    };
  },

  verifyWebhookSignature(rawBody: string, signatureHeader: string | null) {
    return verifyHmacSha256Signature(rawBody, signatureHeader, envConfig().webhookSecret);
  },

  parseWebhook(rawBody: string): ParsedWebhook {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      throw new ShopError('Invalid webhook JSON payload.', 400);
    }
    const eventId = String(parsed?.eventId || parsed?.id || '');
    const providerRef = String(parsed?.providerRef || parsed?.reference || '');
    const orderId = parsed?.orderId ? String(parsed.orderId) : undefined;
    if (!eventId || !providerRef) {
      throw new ShopError('Webhook payload missing eventId or providerRef.', 400);
    }
    return { eventId, providerRef, orderId };
  },
};
