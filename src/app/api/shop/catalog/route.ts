import { prisma } from '@/lib/prisma';
import { json, shopError } from '@/lib/flowers/http';
import { getActivePaymentProvider } from '@/lib/flowers/payments/service';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const [products, zones] = await Promise.all([
      prisma.flowerProduct.findMany({ where: { active: true }, orderBy: { createdAt: 'desc' } }),
      prisma.deliveryZone.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
    ]);
    return json({ products, zones, manualOrdering: process.env.MANUAL_ORDERING_ENABLED === 'true', onlinePayments: getActivePaymentProvider().isConfigured() });
  } catch (error) { return shopError(error); }
}
