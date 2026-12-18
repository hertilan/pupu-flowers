'use client';

import {
  LayoutDashboard,
  Users,
  Settings,
  Flower2,
  ShoppingBag,
  MapPin,
  Tag,
  Image as ImageIcon,
  Calendar,
  Star,
  Repeat,
  FileText,
  type LucideIcon,
} from 'lucide-react';
import { useLayoutEffect, useState } from 'react';
import type { Permission } from '@/types/acl/permissions';
import {
  fetchAccess,
  getCachedAccess,
  subscribeAccess,
  type AccessPayload,
} from '@/lib/access-cache';
import {
  effectivePermissions,
  getWorkspace,
  subscribeWorkspace,
} from '@/lib/workspace';

export type NavLink = {
  name: string;
  href: string;
  icon: LucideIcon;
};

/**
 * Sidebar registry — developer owned.
 * `group` = PATH permissions; user sees the link if they have ANY of them.
 */
export const DASHBOARD_NAV: {
  name: string;
  path: string;
  icon: LucideIcon;
  group: Permission[];
}[] = [
  {
    name: 'Overview',
    path: '/dashboard',
    icon: LayoutDashboard,
    group: ['DASHBOARD_PATH'],
  },
  {
    name: 'Products',
    path: '/dashboard/shop?tab=products',
    icon: Flower2,
    group: ['DASHBOARD_PATH'],
  },
  {
    name: 'Orders',
    path: '/dashboard/shop?tab=orders',
    icon: ShoppingBag,
    group: ['DASHBOARD_PATH'],
  },
  {
    name: 'Delivery Zones',
    path: '/dashboard/shop?tab=zones',
    icon: MapPin,
    group: ['DASHBOARD_PATH'],
  },
  {
    name: 'Promo Codes',
    path: '/dashboard/shop?tab=promotions',
    icon: Tag,
    group: ['DASHBOARD_PATH'],
  },
  {
    name: 'Gallery',
    path: '/dashboard/shop?tab=gallery',
    icon: ImageIcon,
    group: ['DASHBOARD_PATH'],
  },
  {
    name: 'Bookings',
    path: '/dashboard/shop?tab=bookings',
    icon: Calendar,
    group: ['DASHBOARD_PATH'],
  },
  {
    name: 'Reviews',
    path: '/dashboard/shop?tab=reviews',
    icon: Star,
    group: ['DASHBOARD_PATH'],
  },
  {
    name: 'Subscriptions',
    path: '/dashboard/shop?tab=subscriptions',
    icon: Repeat,
    group: ['DASHBOARD_PATH'],
  },
  {
    name: 'Blog & Offers',
    path: '/dashboard/shop?tab=articles',
    icon: FileText,
    group: ['DASHBOARD_PATH'],
  },
  {
    name: 'Users',
    path: '/dashboard/users',
    icon: Users,
    group: ['USERS_PATH'],
  },
  {
    name: 'Settings',
    path: '/dashboard/settings',
    icon: Settings,
    group: ['SETTINGS_PATH'],
  },
];

export function linksFromAccess(
  access: AccessPayload | null,
  businessId: string | null,
): NavLink[] {
  if (!access) return [];
  const perms = effectivePermissions(access, businessId);
  return DASHBOARD_NAV.filter((item) => item.group.some((p) => perms.includes(p))).map(
    (item) => ({
      name: item.name,
      href: item.path,
      icon: item.icon,
    }),
  );
}

/**
 * Nav from access cache. useLayoutEffect applies cache before paint so the
 * sidebar does not flash empty after login (unlike waiting on useEffect + fetch).
 */
export function useDashboardNav() {
  const [access, setAccess] = useState<AccessPayload | null>(() =>
    typeof window !== 'undefined' ? getCachedAccess() : null,
  );
  const [businessId, setBusinessId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? getWorkspace().businessId : null,
  );

  useLayoutEffect(() => {
    setAccess(getCachedAccess());
    setBusinessId(getWorkspace().businessId);
    const unsubAccess = subscribeAccess(() => {
      setAccess(getCachedAccess());
      setBusinessId(getWorkspace().businessId);
    });
    const unsubWorkspace = subscribeWorkspace(() => setBusinessId(getWorkspace().businessId));
    void fetchAccess();
    return () => {
      unsubAccess();
      unsubWorkspace();
    };
  }, []);

  const links = linksFromAccess(access, businessId);
  const codes = effectivePermissions(access, businessId);
  const isAdmin = !!access?.isAdmin || !!access?.isRoot;

  return { links, isAdmin, codes, loading: false, access, businessId };
}
