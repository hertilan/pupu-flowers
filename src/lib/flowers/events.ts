import { EventEmitter } from 'node:events';

export type ShopEvent =
  | { type: 'stock_updated'; productId: string; stock: number; madeToOrder?: boolean }
  | { type: 'order_updated'; orderId: string; userId: string; status: string; paymentStatus: string };

const globalForEvents = globalThis as unknown as { __pupuShopEmitter?: EventEmitter };

function getEmitter(): EventEmitter {
  if (!globalForEvents.__pupuShopEmitter) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalForEvents.__pupuShopEmitter = emitter;
  }
  return globalForEvents.__pupuShopEmitter;
}

export function emitShopEvent(event: ShopEvent) {
  getEmitter().emit('shop-event', event);
}

export function subscribeShopEvents(listener: (event: ShopEvent) => void): () => void {
  const emitter = getEmitter();
  emitter.on('shop-event', listener);
  return () => {
    emitter.off('shop-event', listener);
  };
}
