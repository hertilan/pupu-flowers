'use client';
import { ThemeProvider } from 'next-themes';
import { usePathname } from 'next/navigation';
import { Providers } from '@/components/Providers';
import { Toaster } from '@/components/ui/sonner';
import { Storefront } from '@/components/flowers/storefront';
import { siteConfig } from '@/config/site.config';
import type { ReactNode } from 'react';
export function AppProviders({children}:{children:ReactNode}) {
  const pathname = usePathname();
  const isDashboard = pathname?.startsWith('/dashboard');
  return <ThemeProvider attribute="class" defaultTheme={siteConfig.theme.defaultMode} enableSystem={siteConfig.theme.enableSystem} forcedTheme={isDashboard ? undefined : 'light'} disableTransitionOnChange><Providers><Storefront>{children}</Storefront><Toaster position="bottom-right"/></Providers></ThemeProvider>;
}
