import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/jwt';
import { subscribeShopEvents, type ShopEvent } from '@/lib/flowers/events';

export const dynamic = 'force-dynamic';

async function resolveViewer(request: NextRequest): Promise<{ userId: string; role: string } | null> {
  const token = request.cookies.get('pupu_session')?.value;
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const session = await prisma.session.findUnique({
    where: { sessionToken: token },
    select: {
      userId: true,
      expires: true,
      user: { select: { isActive: true, lockedUntilReset: true, role: true } },
    },
  });
  if (!session || session.userId !== payload.userId || session.expires < new Date() || !session.user.isActive || session.user.lockedUntilReset) {
    return null;
  }
  return { userId: session.userId, role: session.user.role };
}

export async function GET(request: NextRequest) {
  const viewer = await resolveViewer(request);
  const encoder = new TextEncoder();

  let cleanup: (() => void) | null = null;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          /* Stream already closed */
        }
      };

      send('retry: 10000\n\n');

      const unsubscribe = subscribeShopEvents((event: ShopEvent) => {
        if (event.type === 'order_updated') {
          if (!viewer) return;
          if (viewer.role !== 'ADMIN' && viewer.userId !== event.userId) return;
        }
        send(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      });

      const heartbeat = setInterval(() => {
        send(': ping\n\n');
      }, 25_000);

      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          /* Already closed */
        }
      };

      request.signal.addEventListener('abort', () => {
        cleanup?.();
      });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
