import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth-middleware';
import { getOptionalUserId } from '@/lib/flowers/cart';
import { prisma } from '@/lib/prisma';
import { bookingSchema, reviewSchema, subscriptionSchema, parseRequired } from '@/lib/flowers/validation';
import { json, shopError, ShopError } from '@/lib/flowers/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { notifyBookingCreated } from '@/lib/flowers/notifications';

type Context = { params: Promise<{ kind: string }> };

export async function GET(request: NextRequest, context: Context) {
  try {
    const { kind } = await context.params;
    if (kind === 'reviews') {
      const reviews = await prisma.flowerReview.findMany({
        where: { approved: true },
        select: { id: true, userId: true, name: true, rating: true, message: true, createdAt: true },
        take: 100,
        orderBy: { createdAt: 'desc' },
      });
      const userIds = reviews.map(r => r.userId);
      const verifiedOrders = userIds.length
        ? await prisma.flowerOrder.findMany({
            where: {
              userId: { in: userIds },
              OR: [{ paymentStatus: 'PAID' }, { status: 'DELIVERED' }],
            },
            select: { userId: true },
          })
        : [];
      const verifiedSet = new Set(verifiedOrders.map(o => o.userId));
      return json(
        reviews.map(({ userId: _u, ...rest }) => ({
          ...rest,
          verifiedPurchase: verifiedSet.has(_u),
        })),
      );
    }
    if (kind === 'articles') {
      return json(await prisma.flowerArticle.findMany({ where: { published: true }, orderBy: { createdAt: 'desc' }, take: 100 }));
    }
    if (kind === 'gallery') {
      return json(
        await prisma.flowerGalleryItem.findMany({
          where: { published: true },
          orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
          take: 100,
        }),
      );
    }

    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    if (kind === 'bookings') {
      return json(await prisma.flowerBooking.findMany({ where: { userId: auth.payload.userId }, take: 100, orderBy: { createdAt: 'desc' } }));
    }
    if (kind === 'subscriptions') {
      return json(await prisma.flowerSubscription.findMany({ where: { userId: auth.payload.userId } }));
    }
    throw new ShopError('Not found', 404);
  } catch (error) {
    return shopError(error);
  }
}

export async function POST(request: NextRequest, context: Context) {
  try {
    const limited = checkRateLimit(request, 'shop:engagement', 25, 10 * 60_000);
    if (limited) return limited;

    const { kind } = await context.params;
    const body = await request.json();

    if (kind === 'bookings') {
      const userId = await getOptionalUserId(request);
      const created = await prisma.flowerBooking.create({
        data: { ...(userId ? { userId } : {}), ...parseRequired(bookingSchema, body) },
      });
      void notifyBookingCreated(created);
      return json(created, 201);
    }

    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const userId = auth.payload.userId;
    if (kind === 'reviews') {
      const data = parseRequired(reviewSchema, body);
      return json(
        await prisma.flowerReview.upsert({
          where: { userId },
          create: { userId, ...data },
          update: { ...data, approved: false },
        }),
        201,
      );
    }
    if (kind === 'subscriptions') {
      const data = parseRequired(subscriptionSchema, body);
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, isVerified: true } });
      if (!user.isVerified || data.email !== user.email.toLowerCase()) {
        throw new ShopError('Use the verified email address of your account.');
      }
      return json(
        await prisma.flowerSubscription.upsert({
          where: { userId_kind: { userId, kind: data.kind } },
          create: { userId, ...data },
          update: data,
        }),
        201,
      );
    }
    throw new ShopError('Not found', 404);
  } catch (error) {
    return shopError(error);
  }
}
