'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { LogOut, HelpCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiClient } from '@/lib/api-client';
import { logoutToLogin } from '@/lib/logout';
import { useDashboardNav } from '@/hooks/useDashboardNav';
import Logo, { LogoMark } from '@/components/brand/Logo';
import { siteConfig } from '@/config/site.config';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: (collapsed: boolean) => void;
  appName?: string;
  appTagline?: string;
}

const DashboardSidebar = ({
  collapsed,
  onToggleCollapse,
  appTagline = siteConfig.tagline,
}: SidebarProps) => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { links } = useDashboardNav();
  const activeTab = pathname === '/dashboard/shop' ? (searchParams.get('tab') || 'products') : '';

  const handleLogout = () => {
    logoutToLogin((href) => router.replace(href));
  };

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 h-screen bg-card text-card-foreground border-r flex flex-col transition-all duration-300 z-50',
        collapsed ? 'w-16' : 'w-64',
      )}
    >
      <div className="p-4 border-b">
        <Link href="/" className="flex items-center gap-3" aria-label={`${siteConfig.name} home`}>
          {collapsed ? (
            <LogoMark size={36} />
          ) : (
            <Logo
              variant="full"
              size={36}
              showTagline
              tagline={appTagline}
            />
          )}
        </Link>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {links.map((link) => {
          const isActive = link.href.includes('?tab=')
            ? pathname === '/dashboard/shop' && link.href.endsWith(`tab=${activeTab}`)
            : pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.name}
              href={link.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all',
                isActive
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'text-muted-foreground hover:bg-primary/5 hover:text-foreground',
              )}
            >
              <link.icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && <span className="font-medium">{link.name}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t space-y-1">
        <Link
          href="/contact"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-muted-foreground hover:bg-primary/5 hover:text-foreground transition-all"
        >
          <HelpCircle className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span className="font-medium">Help & Support</span>}
        </Link>
        <button
          onClick={handleLogout}
          suppressHydrationWarning
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all"
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span className="font-medium">Log out</span>}
        </button>
      </div>

      <button
        onClick={() => onToggleCollapse(!collapsed)}
        suppressHydrationWarning
        className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-background border flex items-center justify-center hover:bg-secondary transition-colors"
      >
        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>
    </aside>
  );
};

export default DashboardSidebar;
