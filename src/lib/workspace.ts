import {
  accessPermissions,
  getCachedAccess,
  subscribeAccess,
  type AccessPayload,
  type WorkspaceBusiness,
} from '@/lib/access-cache';
import { siteConfig } from '@/config/site.config';

export type WorkspaceState = {
  businessId: string | null;
  branchId: string | null;
};

const STORAGE_KEY = `${siteConfig.storagePrefix}.workspace`;

let memory: WorkspaceState | null = null;
const listeners = new Set<() => void>();

function readStorage(): WorkspaceState {
  if (typeof window === 'undefined') return { businessId: null, branchId: null };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { businessId: null, branchId: null };
    const parsed = JSON.parse(raw) as WorkspaceState;
    return {
      businessId: parsed.businessId || null,
      branchId: parsed.branchId || null,
    };
  } catch {
    return { businessId: null, branchId: null };
  }
}

function writeStorage(state: WorkspaceState) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function notify() {
  listeners.forEach((l) => l());
}

export function subscribeWorkspace(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  return () => listeners.delete(onStoreChange);
}

export function getWorkspace(): WorkspaceState {
  if (!memory) memory = readStorage();
  return memory;
}

export function setWorkspace(next: Partial<WorkspaceState>) {
  const current = getWorkspace();
  memory = {
    businessId: next.businessId !== undefined ? next.businessId : current.businessId,
    branchId: next.branchId !== undefined ? next.branchId : current.branchId,
  };
  writeStorage(memory);
  notify();
}

export function clearWorkspace(options?: { silent?: boolean }) {
  memory = { businessId: null, branchId: null };
  if (typeof window !== 'undefined') localStorage.removeItem(STORAGE_KEY);
  if (!options?.silent) notify();
}

export function getBusinessFromAccess(
  access: AccessPayload | null,
  businessId: string | null,
): WorkspaceBusiness | null {
  if (!access?.businesses?.length || !businessId) return null;
  return access.businesses.find((b) => b.id === businessId) || null;
}

/**
 * Effective UI permissions:
 * - platform role codes (ADMIN/USER system role)
 * - plus active business codes (owner role)
 * Same rules for every feature group (USERS, BUSINESSES, STAFF, …).
 */
export function effectivePermissions(
  access: AccessPayload | null,
  businessId: string | null,
): string[] {
  if (!access) return [];
  if (access.isRoot || access.allAccess) {
    return accessPermissions(access);
  }

  const platform = access.platformCodes || [];
  const biz = getBusinessFromAccess(access, businessId);
  const businessCodes = biz?.codes || [];
  const merged = new Set<string>([...platform, ...businessCodes]);

  // Legacy cache without platformCodes
  if (platform.length === 0 && businessCodes.length === 0) {
    return accessPermissions(access);
  }

  return [...merged];
}

export function resolveWorkspace(
  access: AccessPayload | null,
  preferred?: WorkspaceState | null,
): WorkspaceState {
  const businesses = access?.businesses || [];
  const pref = preferred || getWorkspace();

  // Platform admin defaults to "All businesses" (no tenant context) unless a valid
  // business was explicitly selected.
  if (access?.isAdmin) {
    if (pref.businessId) {
      const business = businesses.find((b) => b.id === pref.businessId);
      if (business) {
        const branches = business.branches || [];
        let branchId: string | null = null;
        if (branches.length) {
          if (pref.branchId && branches.some((b) => b.id === pref.branchId)) {
            branchId = pref.branchId;
          } else {
            branchId = branches[0].id;
          }
        }
        return { businessId: business.id, branchId };
      }
    }
    return { businessId: null, branchId: null };
  }

  if (!businesses.length) return { businessId: null, branchId: null };

  const business =
    businesses.find((b) => b.id === pref.businessId) || businesses[0];

  const branches = business.branches || [];
  let branchId: string | null = null;

  if (branches.length) {
    if (pref.branchId && branches.some((b) => b.id === pref.branchId)) {
      branchId = pref.branchId;
    } else {
      branchId = branches[0].id;
    }
  }

  return { businessId: business.id, branchId };
}

/** Keep stored workspace valid against latest access payload. */
export function syncWorkspaceWithAccess(access: AccessPayload | null) {
  const resolved = resolveWorkspace(access, getWorkspace());
  const current = getWorkspace();
  if (current.businessId !== resolved.businessId || current.branchId !== resolved.branchId) {
    setWorkspace(resolved);
  }
  return resolved;
}

export function canSwitchBranchesFor(
  access: AccessPayload | null,
  businessId: string | null,
): boolean {
  if (!access || !businessId) return false;
  // Platform admin can always switch branches inside a selected business
  if (access.isAdmin) return true;
  const biz = getBusinessFromAccess(access, businessId);
  return !!biz?.canSwitchBranches;
}
