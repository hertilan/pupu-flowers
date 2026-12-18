import { appAcl, aclGroupLabel } from '@/constants/acl';
import {
  filterKnownPermissions,
  isKnownPermission,
  listAllPermissions,
  type Permission,
} from '@/types/acl/permissions';

export { appAcl, aclGroupLabel };
export { filterKnownPermissions, isKnownPermission, listAllPermissions };
export type { Permission };

export const SYSTEM_TENANT = 'SYSTEM';

export const PLATFORM_ROLE_KEYS = ['ADMIN', 'BUSINESS_OWNER', 'USER'] as const;
export type PlatformRoleKey = (typeof PLATFORM_ROLE_KEYS)[number];

/** Bootstrap only — seeded ADMIN nav (dashboard, roles, settings). Not a full ACL catalog. */
export const INITIAL_ADMIN_PERMISSIONS = [
  'DASHBOARD_PATH',
  'DASHBOARD_VIEW',
  'ROLES_PATH',
  'ROLES_VIEW',
  'ROLES_CREATE',
  'ROLES_EDIT',
  'ROLES_DELETE',
  'ROLES_ASSIGN',
  'SETTINGS_PATH',
  'SETTINGS_VIEW',
  'SETTINGS_EDIT',
] as const;

/** Default platform USER role — no business/feature access until assigned via a business role. */
export const INITIAL_USER_PERMISSIONS = [
  'DASHBOARD_PATH',
  'DASHBOARD_VIEW',
  'SETTINGS_PATH',
  'SETTINGS_VIEW',
] as const;

export const PLATFORM_ROLES: {
  key: PlatformRoleKey;
  name: string;
  description: string;
}[] = [
  {
    key: 'ADMIN',
    name: 'Admin',
    description: 'Platform administrator. Manages roles and users.',
  },
  {
    key: 'BUSINESS_OWNER',
    name: 'Business Owner',
    description: 'Ceiling of permissions an owner may use and delegate inside their business.',
  },
  {
    key: 'USER',
    name: 'User',
    description: 'Default platform account. Access comes from this role plus any business roles.',
  },
];

export function slugifyRoleKey(name: string) {
  return (
    name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 64) || 'CUSTOM_ROLE'
  );
}

/** @deprecated alias */
export function listCatalogPermissionCodes() {
  return listAllPermissions() as string[];
}

/** Only developer-known codes; optionally intersect with grantor's ceiling */
export function filterToCatalogCodes(codes: string[], ceiling?: string[]) {
  const known = filterKnownPermissions(codes) as string[];
  if (!ceiling) return known;
  const allow = new Set(ceiling);
  return known.filter((c) => allow.has(c));
}

type LegacyAction = 'VIEW' | 'CREATE' | 'EDIT' | 'DELETE' | 'PATH' | 'REPORT' | 'ASSIGN';

/** Map legacy RESOURCE + ACTION → FEATURE_ACTION catalog code */
export function permissionCode(resource: string, action: LegacyAction | string): string {
  return `${resource}_${action}`.toUpperCase();
}
