import { prisma } from '@/lib/prisma';
import {
  PLATFORM_ROLES,
  SYSTEM_TENANT,
  filterToCatalogCodes,
  listAllPermissions,
  INITIAL_ADMIN_PERMISSIONS,
} from '@/lib/permissions-catalog';
import { appAcl } from '@/constants/acl';
import type { BusinessStatus, PermissionAction } from '@prisma/client';

export { SYSTEM_TENANT };

/** Statuses that unlock business owner permissions. */
export const OPERATIONAL_BUSINESS_STATUSES = ['ACTIVE', 'APPROVED'] as const;

/**
 * Live businesses only.
 * PENDING (awaiting review), REJECTED, and INACTIVE do not grant BUSINESS_OWNER —
 * the account stays platform USER until the business is approved / reactivated.
 */
export function isBusinessOperational(status: BusinessStatus | string): boolean {
  return (OPERATIONAL_BUSINESS_STATUSES as readonly string[]).includes(status);
}

function parseAclCode(code: string): { resource: string; action: PermissionAction } {
  const suffixes: { suffix: string; action: PermissionAction }[] = [
    { suffix: '_CREATE', action: 'CREATE' },
    { suffix: '_EDIT', action: 'EDIT' },
    { suffix: '_DELETE', action: 'DELETE' },
    { suffix: '_VIEW', action: 'VIEW' },
    { suffix: '_PATH', action: 'VIEW' },
    { suffix: '_REPORT', action: 'VIEW' },
    { suffix: '_ASSIGN', action: 'EDIT' },
    { suffix: '_SWITCH', action: 'EDIT' },
  ];
  for (const { suffix, action } of suffixes) {
    if (code.endsWith(suffix)) {
      return { resource: code.slice(0, -suffix.length) || code, action };
    }
  }
  return { resource: code, action: 'VIEW' };
}

function groupForCode(code: string) {
  for (const g of appAcl) {
    if ((g.permissions as readonly string[]).includes(code)) return g.group;
  }
  return parseAclCode(code).resource;
}

/**
 * Persist only the codes being assigned to a role (FK rows).
 * Catalog itself lives in appAcl — never sync the full list into DB.
 */
async function ensurePermissionRows(codes: string[]) {
  const allowed = filterToCatalogCodes(codes);
  const rows = [];
  for (const code of allowed) {
    const { action } = parseAclCode(code);
    const resource = groupForCode(code);
    const row = await prisma.permission.upsert({
      where: { code },
      update: {
        label: code.replaceAll('_', ' '),
        resource,
        action,
        scope: 'BUSINESS',
        description: code,
      },
      create: {
        code,
        label: code.replaceAll('_', ' '),
        resource,
        action,
        scope: 'BUSINESS',
        description: code,
      },
    });
    rows.push(row);
  }
  return rows;
}

/** @deprecated — catalog is code-defined; no full DB sync */
export async function ensurePermissionCatalog() {
  // no-op: permissions are developer-defined in appAcl
}

async function setRoleCodes(roleId: string, codes: string[]) {
  const permissions = await ensurePermissionRows(codes);
  await prisma.rolePermission.deleteMany({ where: { roleId } });
  if (permissions.length) {
    await prisma.rolePermission.createMany({
      data: permissions.map((p) => ({ roleId, permissionId: p.id })),
      skipDuplicates: true,
    });
  }
  return permissions;
}

/**
 * Ensure SYSTEM roles ADMIN, BUSINESS_OWNER, USER exist.
 * If ADMIN has no permissions yet, bootstrap dashboard / roles / settings.
 */
export async function ensurePlatformRoles() {
  for (const def of PLATFORM_ROLES) {
    const role = await prisma.role.upsert({
      where: { tenantKey_key: { tenantKey: SYSTEM_TENANT, key: def.key } },
      update: {
        name: def.name,
        description: def.description,
        isSystem: true,
        isTemplate: false,
        businessId: null,
      },
      create: {
        businessId: null,
        tenantKey: SYSTEM_TENANT,
        key: def.key,
        name: def.name,
        description: def.description,
        isSystem: true,
        isTemplate: false,
      },
    });

    if (def.key === 'ADMIN') {
      const count = await prisma.rolePermission.count({ where: { roleId: role.id } });
      if (count === 0) {
        await setRoleCodes(role.id, [...INITIAL_ADMIN_PERMISSIONS]);
      }
    }
  }
}

export async function ensureSystemRoleTemplates() {
  await ensurePlatformRoles();
}

/** Copy SYSTEM BUSINESS_OWNER ceiling onto a business owner role */
export async function ensureBusinessOwnerRole(businessId: string) {
  await ensurePlatformRoles();

  const systemOwner = await prisma.role.findUnique({
    where: { tenantKey_key: { tenantKey: SYSTEM_TENANT, key: 'BUSINESS_OWNER' } },
    include: { permissions: { include: { permission: true } } },
  });
  const ceilingCodes = systemOwner?.permissions.map((rp) => rp.permission.code) || [];

  const existing = await prisma.role.findUnique({
    where: { tenantKey_key: { tenantKey: businessId, key: 'BUSINESS_OWNER' } },
  });

  if (existing) {
    const count = await prisma.rolePermission.count({ where: { roleId: existing.id } });
    if (count === 0) await setRoleCodes(existing.id, ceilingCodes);
    return existing;
  }

  const role = await prisma.role.create({
    data: {
      businessId,
      tenantKey: businessId,
      key: 'BUSINESS_OWNER',
      name: 'Business Owner',
      description: 'Owner of this business (permissions capped by platform BUSINESS_OWNER)',
      isSystem: true,
      isTemplate: false,
    },
  });
  await setRoleCodes(role.id, ceilingCodes);
  return role;
}

export async function setBusinessOperationalState(
  businessId: string,
  status: BusinessStatus,
  opts?: { reviewedById?: string; rejectionReason?: string | null },
) {
  // ACTIVE/APPROVED → activate branches (owner can operate).
  // PENDING / REJECTED / INACTIVE → deactivate (owner falls back to platform USER).
  const activate = isBusinessOperational(status);

  await prisma.$transaction([
    prisma.business.update({
      where: { id: businessId },
      data: {
        status,
        rejectionReason: status === 'REJECTED' ? opts?.rejectionReason ?? null : null,
        reviewedById: opts?.reviewedById,
        reviewedAt: opts?.reviewedById ? new Date() : undefined,
      },
    }),
    prisma.branch.updateMany({
      where: { businessId },
      data: { isActive: activate },
    }),
  ]);

  if (activate) await ensureBusinessOwnerRole(businessId);
}

/**
 * Effective permissions for UI / gating:
 * - Platform codes from SYSTEM ADMIN/USER role
 * - Per-business codes from ownership (BUSINESS_OWNER role)
 * - Platform ADMIN may grant any catalog code (grantable = full catalog)
 * - `permissions` is the union (legacy); clients should prefer platform + active business
 */
export async function getEffectiveAccess(userId: string, platformRole: string) {
  await ensurePlatformRoles();

  const isAdmin = platformRole === 'ADMIN';
  const platformCodes = new Set<string>();
  const allCodes = new Set<string>();

  const systemKey = isAdmin ? 'ADMIN' : 'USER';
  const platformRoleRow = await prisma.role.findUnique({
    where: { tenantKey_key: { tenantKey: SYSTEM_TENANT, key: systemKey } },
    include: { permissions: { include: { permission: true } } },
  });
  for (const rp of platformRoleRow?.permissions || []) {
    platformCodes.add(rp.permission.code);
    allCodes.add(rp.permission.code);
  }

  // Only ACTIVE/APPROVED owned businesses unlock BUSINESS_OWNER.
  // PENDING, REJECTED, and INACTIVE stay platform USER (no business switcher / codes).
  const owned = await prisma.business.findMany({
    where: {
      ownerUserId: userId,
      status: { in: [...OPERATIONAL_BUSINESS_STATUSES] },
    },
    select: { id: true, name: true, status: true },
  });
  const ownedIds = new Set(owned.map((o) => o.id));

  type BizEntry = {
    id: string;
    name: string;
    status: string;
    codes: Set<string>;
    roleName: string | null;
    roleKey: string | null;
    isOwner: boolean;
  };

  const byBusiness = new Map<string, BizEntry>();

  const ensureEntry = (
    id: string,
    name: string,
    status: string,
    extras?: Partial<Pick<BizEntry, 'roleName' | 'roleKey' | 'isOwner'>>,
  ) => {
    let entry = byBusiness.get(id);
    if (!entry) {
      entry = {
        id,
        name,
        status,
        codes: new Set(),
        roleName: extras?.roleName ?? null,
        roleKey: extras?.roleKey ?? null,
        isOwner: extras?.isOwner ?? ownedIds.has(id),
      };
      byBusiness.set(id, entry);
    } else {
      if (extras?.roleName) entry.roleName = extras.roleName;
      if (extras?.roleKey) entry.roleKey = extras.roleKey;
      if (extras?.isOwner) entry.isOwner = true;
    }
    return entry;
  };

  for (const b of owned) {
    ensureEntry(b.id, b.name, b.status, {
      isOwner: true,
      roleKey: 'BUSINESS_OWNER',
      roleName: 'Business Owner',
    });
  }

  for (const [businessId, entry] of byBusiness) {
    if (!ownedIds.has(businessId)) continue;
    const ownerRole = await prisma.role.findUnique({
      where: { tenantKey_key: { tenantKey: businessId, key: 'BUSINESS_OWNER' } },
      include: { permissions: { include: { permission: true } } },
    });
    if (!ownerRole) continue;
    entry.roleName = ownerRole.name;
    entry.roleKey = ownerRole.key;
    for (const rp of ownerRole.permissions) {
      allCodes.add(rp.permission.code);
      entry.codes.add(rp.permission.code);
    }
  }

  // Platform admin can enter every business (context switch), keeping platform permissions.
  if (isAdmin) {
    const allBusinesses = await prisma.business.findMany({
      select: { id: true, name: true, status: true },
      orderBy: { name: 'asc' },
    });
    for (const b of allBusinesses) {
      ensureEntry(b.id, b.name, b.status);
    }
  }

  const businessIds = [...byBusiness.keys()];
  const branchRows =
    businessIds.length === 0
      ? []
      : await prisma.branch.findMany({
          // Admin sees every branch (incl. inactive on pending tenants); others only active
          where: {
            businessId: { in: businessIds },
            ...(isAdmin ? {} : { isActive: true }),
          },
          select: { id: true, name: true, isActive: true, businessId: true },
          orderBy: { name: 'asc' },
        });

  const branchesByBusiness = new Map<string, { id: string; name: string; isActive: boolean }[]>();
  for (const br of branchRows) {
    const list = branchesByBusiness.get(br.businessId) || [];
    list.push({ id: br.id, name: br.name, isActive: br.isActive });
    branchesByBusiness.set(br.businessId, list);
  }

  const platformList = filterToCatalogCodes([...platformCodes]);
  const allAssigned = filterToCatalogCodes([...allCodes]);
  const catalog = listAllPermissions() as string[];

  const businesses = [...byBusiness.values()]
    .map((b) => {
      const codes = filterToCatalogCodes([...b.codes]);
      const canSwitchBranches = isAdmin
        ? true
        : b.isOwner || codes.includes('BRANCHES_SWITCH');
      const branches = branchesByBusiness.get(b.id) || [];

      return {
        id: b.id,
        name: b.name,
        status: b.status,
        roleName: b.roleName,
        roleKey: b.roleKey,
        isOwner: b.isOwner,
        codes,
        canSwitchBranches,
        branches,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    isAdmin,
    isRoot: false,
    allAccess: false,
    platformCodes: platformList,
    /** Platform role only — clients merge with active business via effectivePermissions */
    permissions: platformList,
    codes: platformList,
    /** Ceiling when editing roles: admin = full catalog; others = all codes they hold */
    grantable: isAdmin ? catalog : allAssigned,
    businesses,
  };
}

export function hasAnyPermission(codes: string[], required: string[], allAccess?: boolean) {
  if (allAccess) return true;
  if (!required.length) return true;
  return required.some((code) => codes.includes(code));
}

/** True if user holds any of the codes on their platform role or (optional) a business. */
export async function userHasAnyCatalogPermission(
  userId: string,
  platformRole: string,
  codes: string[],
  businessId?: string | null,
) {
  const access = await getEffectiveAccess(userId, platformRole);
  if (access.isRoot || access.allAccess) return true;
  const held = new Set<string>([
    ...(access.platformCodes || []),
    ...(businessId
      ? access.businesses.find((b) => b.id === businessId)?.codes || []
      : []),
  ]);
  return codes.some((code) => held.has(code));
}

export async function userCanAccessBusiness(
  userId: string,
  businessId: string,
  isPlatformAdmin: boolean,
) {
  if (isPlatformAdmin) return true;
  const owned = await prisma.business.findFirst({
    where: {
      id: businessId,
      ownerUserId: userId,
      status: { in: [...OPERATIONAL_BUSINESS_STATUSES] },
    },
  });
  return !!owned;
}

export async function userHasPermissionCode(
  userId: string,
  businessId: string | null,
  code: string,
  isPlatformAdmin: boolean,
) {
  if (isPlatformAdmin) return true;
  const access = await getEffectiveAccess(userId, 'USER');
  if (!businessId) return access.codes.includes(code);
  const biz = access.businesses.find((b) => b.id === businessId);
  return access.codes.includes(code) || !!biz?.codes.includes(code);
}

/**
 * Assign permissions to a role — only known codes, and only ⊆ grantor's ceiling
 * (except platform ADMIN who can assign anything in the catalog).
 */
export async function setRolePermissionsFromCatalog(
  roleId: string,
  permissionCodes: string[],
  grantorCeiling?: string[] | null,
) {
  const codes = filterToCatalogCodes(permissionCodes, grantorCeiling || undefined);
  return setRoleCodes(roleId, codes);
}

/** Check FEATURE_ACTION on a business: platform admins and operational owners pass. */
export async function userHasBusinessPermission(
  userId: string,
  businessId: string,
  resource: string,
  action: PermissionAction | string,
  isPlatformAdmin: boolean,
) {
  if (isPlatformAdmin) return true;
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business) return false;
  return business.ownerUserId === userId && isBusinessOperational(business.status);
}
