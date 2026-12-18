'use client';
import { usePathname } from 'next/navigation';
import { ShopProvider } from './shop-context';
import { ShopLayout } from './shop-layout';
import type { ReactNode } from 'react';
const paths = ['/login', '/register', '/forgot-password', '/reset-password', '/', '/shop', '/weddings-events', '/corporate-subscriptions', '/funeral-sympathy', '/booking', '/delivery', '/about', '/gallery-reviews', '/blog', '/contact', '/checkout', '/tracking', '/newsletter', '/offers', '/privacy', '/terms', '/returns', '/flower-admin'];
export function Storefront({ children }: { children: ReactNode }) {
  const path = usePathname();
  return <ShopProvider>{paths.includes(path) || path.startsWith('/flowers/') || path.startsWith('/occasions/') || path.startsWith('/tracking/') ? <ShopLayout>{children}</ShopLayout> : children}</ShopProvider>;
}
