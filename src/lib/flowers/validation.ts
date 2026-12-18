import { z } from 'zod';
// This template disables strictNullChecks, which makes Zod's inferred object fields optional.
// These commerce schemas have no optional outputs; defaults are materialized by parse.
export function parseRequired<S extends z.ZodTypeAny>(schema: S, input: unknown): Required<z.output<S>> {
  return schema.parse(input) as Required<z.output<S>>;
}

export const occasions = ['Birthdays', "Valentine’s Day", "Mother’s Day", "International Women’s Day", 'Anniversaries', 'Weddings', 'Gusaba & Gukwa', 'Graduations', 'New babies', 'Get well', 'Airport & dignitary welcomes', 'Corporate events', 'Kwibuka', 'Funeral & sympathy', 'Easter', 'Eid', 'Christmas', 'New Year'];
const name = z.string().trim().min(2).max(100);
const email = z.string().trim().email().max(254).transform(v => v.toLowerCase());
const phone = z.string().trim().regex(/^\+?[0-9 ()-]{7,25}$/);
export function kigaliDate(now = new Date()) {
  return new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export function validFutureDate(value: string, now = new Date()) {
  const date = new Date(`${value}T12:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value && value > kigaliDate(now) &&
    value <= kigaliDate(new Date(now.getTime() + 366 * 86400000));
}
const date = z.string().refine(v => validFutureDate(v), 'Choose a valid future date within one year.');
export const orderSchema = z.object({
  requestKey: z.string().uuid(),
  items: z.array(z.object({ productId: z.string().min(1).max(100), quantity: z.number().int().min(1).max(20) }).strict()).min(1).max(30),
  buyerName: name, email, phone, recipientName: name, recipientPhone: phone,
  address: z.string().trim().min(5).max(300), zoneId: z.string().min(1).max(100),
  deliveryDate: date, gift: z.string().trim().max(300).default(''),
  promoCode: z.string().trim().max(40).transform(v => v.toUpperCase()).optional().default(''),
  paymentMethod: z.enum(['MANUAL', 'MOMO', 'AIRTEL', 'CARD']),
}).strict().refine(v => new Set(v.items.map(i => i.productId)).size === v.items.length, 'Duplicate product lines are not allowed.');
export const bookingSchema = z.object({ name, email, phone, date, timeSlot: z.string().trim().max(60).optional().default(''), occasion: z.enum(occasions as [string, ...string[]]), message: z.string().trim().min(5).max(2000) }).strict();
export const reviewSchema = z.object({ name, rating: z.number().int().min(1).max(5), message: z.string().trim().min(10).max(1500) }).strict();
export const subscriptionSchema = z.object({ email, kind: z.enum(['NEWSLETTER', 'FLOWERS', 'CORPORATE']), planName: z.string().trim().max(80).optional().default(''), frequency: z.string().trim().max(40).optional().default(''), message: z.string().trim().max(2000).default(''), active: z.boolean().default(true) }).strict();
export const galleryItemSchema = z.object({
  title: name,
  titleRw: z.string().max(100).default(''),
  category: z.enum(['BOUQUET', 'WEDDING', 'EVENT', 'CORPORATE']),
  image: z.string().max(2000).refine(v => /^\/images\/[\w./-]+$/.test(v) || /^https:\/\//.test(v), 'Use a local image path or HTTPS image.'),
  caption: z.string().trim().max(300).default(''),
  featured: z.boolean().default(false),
  published: z.boolean().default(true),
}).strict();
export const promotionSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/).transform(v => v.toUpperCase()),
  type: z.enum(['PERCENT', 'FIXED']),
  value: z.number().int().min(1).max(100000000),
  minOrderAmount: z.number().int().min(0).max(100000000).default(0),
  maxUses: z.number().int().min(1).max(1000000).nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  active: z.boolean().default(true),
}).strict().refine(v => v.type !== 'PERCENT' || v.value <= 100, 'Percentage discount cannot exceed 100%.');
export const productSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100), name,
  nameRw: z.string().max(100).default(''), description: z.string().min(5).max(5000), descriptionRw: z.string().max(5000).default(''),
  image: z.string().max(2000).refine(v => /^\/images\/[\w./-]+$/.test(v) || /^https:\/\//.test(v), 'Use a local image path or HTTPS image.'),
  price: z.number().int().min(1).max(100000000), stock: z.number().int().min(0).max(100000),
  madeToOrder: z.boolean().optional().default(false),
  occasions: z.array(z.string().max(100)).max(25), active: z.boolean(),
}).strict();
export const zoneSchema = z.object({ name, charge: z.number().int().min(0).max(1000000), active: z.boolean() }).strict();
export const articleSchema = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/).max(100), title: name, titleRw: z.string().max(100).default(''), body: z.string().min(10).max(30000), bodyRw: z.string().max(30000).default(''), kind: z.enum(['BLOG', 'OFFER']), published: z.boolean() }).strict();
export const orderTransitions = {
  REQUESTED: ['CONFIRMED', 'CANCELLED'], CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['DISPATCHED', 'CANCELLED'], DISPATCHED: ['DELIVERED'], DELIVERED: [], CANCELLED: [],
} as const;
export type OrderStatus = keyof typeof orderTransitions;
export function canTransition(from: OrderStatus, to: OrderStatus) {
  const allowed = orderTransitions[from] as readonly string[] | undefined;
  return allowed ? allowed.includes(to) : false;
}
export function calculateDiscount(
  subtotal: number,
  promo: { type: 'PERCENT' | 'FIXED'; value: number; minOrderAmount: number },
) {
  if (subtotal <= 0 || promo.value <= 0 || subtotal < promo.minOrderAmount) return 0;
  if (promo.type === 'PERCENT') {
    const pct = Math.min(100, Math.max(0, promo.value));
    return Math.min(subtotal, Math.round((subtotal * pct) / 100));
  }
  return Math.min(subtotal, promo.value);
}

export function calculateTotal(items: { price: number; quantity: number }[], delivery: number, discount = 0) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const safeDiscount = Math.max(0, Math.min(subtotal, Math.trunc(discount)));
  const total = subtotal - safeDiscount + delivery;
  if (!Number.isSafeInteger(total) || subtotal < 0 || delivery < 0) throw new Error('Invalid order total');
  return { subtotal, deliveryCharge: delivery, total };
}
