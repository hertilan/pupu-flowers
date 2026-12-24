'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type MouseEvent, type CSSProperties } from 'react';
import { type CartLine, type PresentationChoice, type Product, type WrapChoice, type Zone, previewProducts, readCart } from '@/lib/flowers/types';
import type { CheckoutDraft } from '@/lib/flowers/cart';
import { apiClient } from '@/lib/api-client';

export async function shopRequest<T>(path: string, data?: unknown, method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'): Promise<T> {
  const token = apiClient.getToken();
  const resolvedMethod = method ?? (data === undefined ? 'GET' : 'POST');
  const response = await fetch(`/api/shop/${path}`, {
    method: resolvedMethod,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    cache: 'no-store',
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Unable to complete your request.');
  return result;
}

export type ShopUser = {
  id: string;
  email: string;
  name: string | null;
  phone?: string | null;
  role: string;
  avatarUrl?: string | null;
  isVerified?: boolean;
};

type ServerCartResponse = {
  items: CartLine[];
  subtotal: number;
  count: number;
  draft: CheckoutDraft | null;
};

function useShopState() {
  const [products, setProducts] = useState<Product[]>(previewProducts);
  const [zones, setZones] = useState<Zone[]>([]);
  const [manualOrdering, setManualOrdering] = useState(false);
  const [onlinePayments, setOnlinePayments] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [loading, setLoading] = useState(true);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [draft, setDraft] = useState<CheckoutDraft | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [language, setLanguage] = useState<'en' | 'rw'>('en');
  const [cartOpen, setCartOpen] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [orderUpdateTick, setOrderUpdateTick] = useState(0);
  const bagRef = useRef<HTMLButtonElement>(null);
  const [flight, setFlight] = useState<{ image: string; x: number; y: number; dx: number; dy: number } | null>(null);
  const [user, setUser] = useState<ShopUser | null>(null);
  const [userLoading, setUserLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const cached = sessionStorage.getItem('pupu-user-v1');
      if (cached) {
        setUser(JSON.parse(cached) as ShopUser);
        setUserLoading(false);
      }
    } catch { /* Ignore cache errors */ }
    try {
      const token = apiClient.getToken();
      const res = await fetch('/api/profile', {
        credentials: 'same-origin',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        cache: 'no-store',
      });
      if (!res.ok) {
        setUser(null);
        try { sessionStorage.removeItem('pupu-user-v1'); } catch { /* Ignore */ }
        return;
      }
      const body = await res.json();
      const nextUser = body?.success && body?.data ? (body.data as ShopUser) : null;
      setUser(nextUser);
      try {
        if (nextUser) sessionStorage.setItem('pupu-user-v1', JSON.stringify(nextUser));
        else sessionStorage.removeItem('pupu-user-v1');
      } catch { /* Ignore */ }
    } catch {
      setUser(null);
    } finally {
      setUserLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    try {
      await apiClient.logout();
    } catch {
      /* Ignore logout errors */
    } finally {
      apiClient.clearToken();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let legacyLines: CartLine[] = [];
    try {
      legacyLines = readCart(JSON.parse(localStorage.getItem('pupu-cart-v1') || '[]'));
      setLanguage(localStorage.getItem('pupu-language') === 'rw' ? 'rw' : 'en');
    } catch { /* Storage may be disabled. */ }

    shopRequest<ServerCartResponse>('cart')
      .then(async data => {
        if (!active) return;
        if (data.items.length > 0) {
          setLines(data.items);
          setDraft(data.draft);
        } else if (legacyLines.length > 0) {
          const synced = await shopRequest<ServerCartResponse>('cart', { action: 'sync', items: legacyLines });
          if (!active) return;
          setLines(synced.items);
          setDraft(synced.draft ?? data.draft);
        } else {
          setLines([]);
          setDraft(data.draft);
        }
      })
      .catch(() => {
        if (active && legacyLines.length > 0) setLines(legacyLines);
      })
      .finally(() => {
        if (active) setHydrated(true);
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (hydrated) {
      document.documentElement.lang = language;
      try { localStorage.setItem('pupu-language', language); } catch { /* Optional preference. */ }
    }
  }, [language, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem('pupu-cart-v1', JSON.stringify(lines));
    } catch { /* Optional backup */ }
  }, [lines, hydrated]);

  useEffect(() => {
    let active = true;
    try {
      const cached = sessionStorage.getItem('pupu-catalog-v1');
      if (cached) {
        const parsed = JSON.parse(cached) as { products?: Product[]; zones?: Zone[]; manualOrdering?: boolean; onlinePayments?: boolean };
        if (Array.isArray(parsed.products) && parsed.products.length) {
          setProducts(parsed.products);
          setZones(Array.isArray(parsed.zones) ? parsed.zones : []);
          setManualOrdering(Boolean(parsed.manualOrdering));
          setOnlinePayments(Boolean(parsed.onlinePayments));
          setLoading(false);
        }
      }
    } catch { /* Ignore cache errors */ }

    shopRequest<{ products: Product[]; zones: Zone[]; manualOrdering: boolean; onlinePayments?: boolean }>('catalog').then(data => {
      if (!active) return;
      const nextProducts = data.products.length ? data.products : previewProducts;
      setProducts(nextProducts);
      setZones(data.zones);
      setManualOrdering(data.manualOrdering);
      setOnlinePayments(Boolean(data.onlinePayments));
      try {
        sessionStorage.setItem('pupu-catalog-v1', JSON.stringify({
          products: nextProducts,
          zones: data.zones,
          manualOrdering: data.manualOrdering,
          onlinePayments: Boolean(data.onlinePayments),
        }));
      } catch { /* Ignore storage quota */ }
    }).catch(() => { if (active) setCatalogError('Our live collection is temporarily unavailable. These arrangements are inspiration only.'); }).finally(() => { if (active) setLoading(false); });

    // Real-time SSE listener with gentle fallback only when SSE fails.
    let es: EventSource | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    const startPolling = () => {
      if (pollTimer) return;
      pollTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        shopRequest<{ products: Product[] }>('catalog')
          .then(data => {
            if (active && data.products.length) setProducts(data.products);
          })
          .catch(() => undefined);
      }, 60_000);
    };

    if (typeof EventSource !== 'undefined') {
      es = new EventSource('/api/shop/events');
      es.addEventListener('stock_updated', event => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as { productId: string; stock: number; madeToOrder?: boolean };
          setProducts(prev =>
            prev.map(p =>
              p.id === payload.productId
                ? { ...p, stock: payload.stock, ...(payload.madeToOrder !== undefined ? { madeToOrder: payload.madeToOrder } : {}) }
                : p,
            ),
          );
        } catch { /* Ignore malformed event */ }
      });
      es.addEventListener('order_updated', () => {
        setOrderUpdateTick(t => t + 1);
      });
      es.onerror = () => {
        es?.close();
        es = null;
        startPolling();
      };
    }

    return () => {
      active = false;
      es?.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, []);

  const syncCartMutation = useCallback((payload: unknown) => {
    shopRequest<ServerCartResponse>('cart', payload)
      .then(data => {
        setLines(data.items);
        if (data.draft) setDraft(data.draft);
      })
      .catch(() => { /* Keep optimistic local state if offline */ });
  }, []);

  const add = (product: Product, event?: MouseEvent<HTMLButtonElement>, quantity = 1, options?: { wrap?: WrapChoice; presentation?: PresentationChoice }) => {
    if (product.preview || (!product.madeToOrder && product.stock < 1)) return;
    const cleanQty = Math.max(1, Math.trunc(quantity));
    const maxAllowed = product.madeToOrder ? 20 : Math.min(20, product.stock);
    setLines(previous => {
      const old = previous.find(l => l.productId === product.id);
      const amount = Math.min(maxAllowed, cleanQty + (old?.quantity || 0));
      const wrap = options?.wrap ?? old?.wrap;
      const presentation = options?.presentation ?? old?.presentation;
      const nextLine: CartLine = { productId: product.id, quantity: amount, ...(wrap ? { wrap } : {}), ...(presentation ? { presentation } : {}) };
      return old ? previous.map(l => l.productId === product.id ? nextLine : l) : [...previous, nextLine];
    });
    syncCartMutation({
      action: 'add',
      productId: product.id,
      quantity: cleanQty,
      ...(options?.wrap ? { wrap: options.wrap } : {}),
      ...(options?.presentation ? { presentation: options.presentation } : {}),
    });
    setNotice(`${product.name} added to your bag`);
    if (event && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const from = event.currentTarget.getBoundingClientRect(), to = bagRef.current?.getBoundingClientRect();
      if (to) setFlight({ image: product.image, x: from.left, y: from.top, dx: to.left - from.left, dy: to.top - from.top });
    }
  };

  const change = (id: string, delta: number) => {
    let nextQty = 0;
    setLines(prev => prev.map(l => {
      if (l.productId !== id) return l;
      nextQty = Math.min(20, Math.max(0, l.quantity + delta));
      return { ...l, quantity: nextQty };
    }).filter(l => l.quantity > 0));
    syncCartMutation(nextQty <= 0 ? { action: 'remove', productId: id } : { action: 'set', productId: id, quantity: nextQty });
  };

  const clear = () => {
    setLines([]);
    setDraft(null);
    syncCartMutation({ action: 'clear' });
  };

  const saveDraft = useCallback((nextDraft: CheckoutDraft) => {
    shopRequest('cart/draft', nextDraft, 'PATCH').catch(() => undefined);
  }, []);

  return { products, zones, manualOrdering, onlinePayments, orderUpdateTick, catalogError, loading, lines, draft, saveDraft, hydrated, language, setLanguage, cartOpen, setCartOpen, saved, bagRef, notice, flight, setFlight, add, user, userLoading, refreshUser, logout,
    t: (en: string, rw: string) => language === 'rw' ? rw : en,
    toggleSave: (id: string) => setSaved(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]),
    change,
    clear,
    count: lines.reduce((n,l) => n + l.quantity, 0),
    total: lines.reduce((n,l) => n + (products.find(p => p.id === l.productId)?.price || 0) * l.quantity, 0),
  };
}
const ShopContext = createContext<ReturnType<typeof useShopState> | null>(null);
export function ShopProvider({ children }: { children: ReactNode }) {
  const shop = useShopState();
  return <ShopContext.Provider value={shop}>{children}<span className="sr-only" aria-live="polite">{shop.notice}</span>{shop.flight && <img src={shop.flight.image} alt="" className="flying-flower" style={{ left: shop.flight.x, top: shop.flight.y, '--flower-flight-x': `${shop.flight.dx}px`, '--flower-flight-y': `${shop.flight.dy}px` } as CSSProperties} onAnimationEnd={() => shop.setFlight(null)} />}</ShopContext.Provider>;
}
export function useShop() { const shop = useContext(ShopContext); if (!shop) throw new Error('ShopProvider is required'); return shop; }
