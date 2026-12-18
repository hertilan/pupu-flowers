import { createHmac, timingSafeEqual } from 'node:crypto';
import { ShopError } from '../http';

export type PaymentMethod = 'MOMO' | 'AIRTEL' | 'CARD';

export type InitiatePaymentInput = {
  orderId: string;
  amount: number;
  currency: 'RWF';
  method: PaymentMethod;
  email: string;
  phone?: string;
  idempotencyKey: string;
  callbackUrl: string;
};

export type InitiatePaymentResult = {
  providerRef: string;
  status: 'PENDING' | 'FAILED';
  redirectUrl?: string;
  instructions?: string;
  raw: unknown;
};

export type VerifyPaymentResult = {
  status: 'PENDING' | 'PAID' | 'FAILED';
  failureReason?: string;
  raw: unknown;
};

export type ParsedWebhook = {
  eventId: string;
  providerRef: string;
  orderId?: string;
};

export interface PaymentProvider {
  readonly name: string;
  isConfigured(): boolean;
  initiate(input: InitiatePaymentInput): Promise<InitiatePaymentResult>;
  verify(providerRef: string): Promise<VerifyPaymentResult>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean;
  parseWebhook(rawBody: string): ParsedWebhook;
}

export function verifyHmacSha256Signature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || !signatureHeader) return false;
  const cleaned = signatureHeader.replace(/^sha256=/i, '').trim();
  if (!/^[a-f0-9]{64}$/i.test(cleaned)) return false;

  const expectedHex = createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const receivedBuf = Buffer.from(cleaned.toLowerCase(), 'hex');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return timingSafeEqual(expectedBuf, receivedBuf);
}

const unconfiguredProvider: PaymentProvider = {
  name: 'unconfigured',
  isConfigured: () => false,
  async initiate() {
    throw new ShopError('Online payments are not configured. No payment has been taken.', 503);
  },
  async verify() {
    throw new ShopError('Online payments are not configured.', 503);
  },
  verifyWebhookSignature: () => false,
  parseWebhook() {
    throw new ShopError('Online payments are not configured.', 503);
  },
};

export function getUnconfiguredProvider(): PaymentProvider {
  return unconfiguredProvider;
}
