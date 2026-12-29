import { sendEmail } from '@/lib/email';
import { siteConfig } from '@/config/site.config';
import { money } from './types';

const STATUS_HEADLINES: Record<string, string> = {
  REQUESTED: 'Order Request Received',
  CONFIRMED: 'Order Confirmed by Pupu Flowers',
  PREPARING: 'Our Florists Are Preparing Your Bouquet',
  DISPATCHED: 'Your Flowers Are Out for Delivery in Kigali',
  DELIVERED: 'Your Flowers Have Been Delivered',
  CANCELLED: 'Order Cancelled',
};

function appUrl(path: string) {
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const base = (
    process.env.NEXT_PUBLIC_APP_URL ||
    (vercelHost ? `https://${vercelHost}` : '') ||
    siteConfig.url ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');
  return `${base}${path}`;
}

function wrapEmailHtml(title: string, intro: string, details: string[], ctaLabel: string, ctaHref: string) {
  return `
    <div style="font-family: 'DM Sans', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px 24px; background: #fcfaf7; color: #2a211e; border: 1px solid #eadfd6; border-radius: 8px;">
      <h2 style="margin: 0 0 12px; color: #8b1e3f; font-size: 22px;">${title}</h2>
      <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6;">${intro}</p>
      <div style="background: #ffffff; border: 1px solid #eadfd6; border-radius: 6px; padding: 14px 16px; margin-bottom: 20px; font-size: 14px; line-height: 1.7;">
        ${details.map(d => `<div>${d}</div>`).join('')}
      </div>
      <a href="${ctaHref}" style="display: inline-block; padding: 11px 22px; background: #8b1e3f; color: #ffffff; text-decoration: none; border-radius: 4px; font-size: 14px; font-weight: 600;">${ctaLabel}</a>
      <p style="margin: 22px 0 0; font-size: 12px; color: #75655f;">Pupu Flowers · Kigali, Rwanda</p>
    </div>
  `;
}

async function safeSend(opts: { to: string; subject: string; body: string; html: string }) {
  if (!opts.to || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) return;
  await sendEmail(opts).catch(() => undefined);
}

export async function notifyOrderCreated(order: {
  id: string;
  guestToken?: string | null;
  buyerName: string;
  email: string;
  total: number;
  deliveryDate: string;
  zoneName: string;
}) {
  const trackUrl = appUrl(`/tracking/${order.id}${order.guestToken ? `?token=${encodeURIComponent(order.guestToken)}` : ''}`);
  await safeSend({
    to: order.email,
    subject: `Pupu Flowers · Order Received (${order.id})`,
    body: `Hello ${order.buyerName}, we received your order ${order.id} (${money(order.total)}) for ${order.deliveryDate} in ${order.zoneName}. Track it at ${trackUrl}`,
    html: wrapEmailHtml(
      'Thank you for your order!',
      `Hello ${order.buyerName}, we have received your flower order request.`,
      [
        `<strong>Order ID:</strong> ${order.id}`,
        `<strong>Total:</strong> ${money(order.total)}`,
        `<strong>Delivery Date:</strong> ${order.deliveryDate}`,
        `<strong>Kigali Zone:</strong> ${order.zoneName}`,
      ],
      'Track Your Order',
      trackUrl,
    ),
  });
}

export async function notifyOrderStatusChanged(order: {
  id: string;
  guestToken?: string | null;
  buyerName: string;
  email: string;
  deliveryDate: string;
  zoneName: string;
}, status: string, message: string) {
  const trackUrl = appUrl(`/tracking/${order.id}${order.guestToken ? `?token=${encodeURIComponent(order.guestToken)}` : ''}`);
  const headline = STATUS_HEADLINES[status] || `Order Update: ${status}`;
  await safeSend({
    to: order.email,
    subject: `Pupu Flowers · ${headline} (${order.id})`,
    body: `Hello ${order.buyerName}, ${headline}. ${message} Track your order: ${trackUrl}`,
    html: wrapEmailHtml(
      headline,
      `Hello ${order.buyerName}, here is the latest update on your order <strong>${order.id}</strong>:`,
      [
        `<strong>Status:</strong> ${headline}`,
        `<strong>Update:</strong> ${message}`,
        `<strong>Delivery Date:</strong> ${order.deliveryDate} (${order.zoneName})`,
      ],
      'View Live Order Tracking',
      trackUrl,
    ),
  });
}

export async function notifyOrderPaid(order: {
  id: string;
  buyerName: string;
  email: string;
  total: number;
}) {
  const trackUrl = appUrl(`/tracking/${order.id}`);
  await safeSend({
    to: order.email,
    subject: `Pupu Flowers · Payment Confirmed (${order.id})`,
    body: `Hello ${order.buyerName}, payment of ${money(order.total)} for order ${order.id} has been confirmed. Track your order: ${trackUrl}`,
    html: wrapEmailHtml(
      'Payment Confirmed',
      `Hello ${order.buyerName}, your payment for order <strong>${order.id}</strong> has been confirmed.`,
      [
        `<strong>Amount Paid:</strong> ${money(order.total)}`,
        `<strong>Status:</strong> Paid · Preparing next steps`,
      ],
      'Track Your Order',
      trackUrl,
    ),
  });
}

export async function notifyRefundRequested(order: {
  id: string;
  buyerName: string;
  email: string;
  total: number;
}, reason: string) {
  const trackUrl = appUrl(`/tracking/${order.id}`);
  await safeSend({
    to: order.email,
    subject: `Pupu Flowers · Refund / Issue Claim Received (${order.id})`,
    body: `Hello ${order.buyerName}, we received your refund/issue claim for order ${order.id}: "${reason}". Our Kigali team will review and respond shortly.`,
    html: wrapEmailHtml(
      'Refund / Issue Claim Received',
      `Hello ${order.buyerName}, our team has received your request for order <strong>${order.id}</strong>.`,
      [
        `<strong>Order Total:</strong> ${money(order.total)}`,
        `<strong>Reason:</strong> ${reason}`,
      ],
      'View Order Details',
      trackUrl,
    ),
  });
  const adminEmail = process.env.EMAIL_USER;
  if (adminEmail) {
    await safeSend({
      to: adminEmail,
      subject: `Admin Alert · Refund Claim on Order ${order.id}`,
      body: `${order.buyerName} (${order.email}) requested a refund/review on order ${order.id} (${money(order.total)}): ${reason}`,
      html: wrapEmailHtml(
        'Customer Refund Claim',
        `A customer submitted a refund or issue claim on order <strong>${order.id}</strong>.`,
        [
          `<strong>Customer:</strong> ${order.buyerName} (${order.email})`,
          `<strong>Amount:</strong> ${money(order.total)}`,
          `<strong>Reason:</strong> ${reason}`,
        ],
        'Open Admin Orders',
        appUrl('/dashboard/shop?tab=orders'),
      ),
    });
  }
}

export async function notifyBookingCreated(booking: {
  id: string;
  name: string;
  email: string;
  date: string;
  timeSlot?: string | null;
  occasion: string;
}) {
  const trackingUrl = appUrl('/tracking');
  await safeSend({
    to: booking.email,
    subject: `Pupu Flowers · Consultation Booking Received (${booking.date})`,
    body: `Hello ${booking.name}, we received your floral consultation request for ${booking.occasion} on ${booking.date}${booking.timeSlot ? ` (${booking.timeSlot})` : ''}.`,
    html: wrapEmailHtml(
      'Consultation Request Received',
      `Hello ${booking.name}, thank you for booking a floral consultation with Pupu Flowers.`,
      [
        `<strong>Occasion:</strong> ${booking.occasion}`,
        `<strong>Requested Date:</strong> ${booking.date}`,
        ...(booking.timeSlot ? [`<strong>Preferred Slot:</strong> ${booking.timeSlot}`] : []),
        `<strong>Status:</strong> Requested · Awaiting confirmation`,
      ],
      'View My Bookings',
      trackingUrl,
    ),
  });
}

export async function notifyBookingStatusChanged(booking: {
  id: string;
  name: string;
  email: string;
  date: string;
  timeSlot?: string | null;
  occasion: string;
  status: string;
}) {
  const trackingUrl = appUrl('/tracking');
  await safeSend({
    to: booking.email,
    subject: `Pupu Flowers · Booking ${booking.status} (${booking.date})`,
    body: `Hello ${booking.name}, your ${booking.occasion} consultation on ${booking.date} is now ${booking.status}.`,
    html: wrapEmailHtml(
      `Booking ${booking.status}`,
      `Hello ${booking.name}, your floral consultation booking has been updated.`,
      [
        `<strong>Occasion:</strong> ${booking.occasion}`,
        `<strong>Date:</strong> ${booking.date}${booking.timeSlot ? ` · ${booking.timeSlot}` : ''}`,
        `<strong>New Status:</strong> ${booking.status}`,
      ],
      'View My Bookings',
      trackingUrl,
    ),
  });
}
