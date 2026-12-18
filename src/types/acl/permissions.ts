import { appAcl } from '@/constants/acl';

export type PermissionGroups = typeof appAcl;
export type PermissionGroup = PermissionGroups[number];
export type Permission = PermissionGroups[number]['permissions'][number];
export type AclGroup = PermissionGroups[number]['group'];
export type AclMode = 'group' | 'permission' | 'none';

export function listAllPermissions(): Permission[] {
  return appAcl.flatMap((g) => [...g.permissions]) as Permission[];
}

export function isKnownPermission(code: string): code is Permission {
  return (listAllPermissions() as string[]).includes(code);
}

export function filterKnownPermissions(codes: string[]): Permission[] {
  return codes.filter(isKnownPermission);
}

/** Feature groups unlocked by the user's permission codes */
export function groupsFromPermissions(permissions: string[]): AclGroup[] {
  const set = new Set<AclGroup>();
  for (const acl of appAcl) {
    if (acl.permissions.some((p) => permissions.includes(p))) {
      set.add(acl.group);
    }
  }
  return [...set];
}
