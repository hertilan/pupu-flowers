import { apiClient } from '@/lib/api-client';
import { siteConfig } from '@/config/site.config';

export type WorkspaceBranch = {
  id: string;
  name: string;
  isActive: boolean;
};

export type WorkspaceBusiness = {
  id: string;
  name: string;
  status: string;
  roleName?: string | null;
  roleKey?: string | null;
  isOwner?: boolean;
  codes: string[];
  canSwitchBranches: boolean;
  branches: WorkspaceBranch[];
};

export type AccessPayload = {
  isAdmin?: boolean;
  isRoot?: boolean;
  allAccess?: boolean;
  platformCodes?: string[];
  permissions?: string[];
  codes?: string[];
  grantable?: string[];
  businesses?: WorkspaceBusiness[];
};

const STORAGE_KEY = `${siteConfig.storagePrefix}.access`;

let memory: AccessPayload | null = null;
let inflight: Promise<AccessPayload | null> | null = null;
const listeners = new Set<() => void>();

function readStorage(): AccessPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AccessPayload;
  } catch {
    return null;
  }
}

function writeStorage(access: AccessPayload | null) {
  if (typeof window === 'undefined') return;
  if (!access) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(access));
}

function notify() {
  listeners.forEach((l) => l());
}

/** For useSyncExternalStore — re-render when access cache changes. */
export function subscribeAccess(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  return () => listeners.delete(onStoreChange);
}

/** Sync read — used for instant sidebar (no flash / wait). */
export function getCachedAccess(): AccessPayload | null {
  if (memory) return memory;
  memory = readStorage();
  return memory;
}

export function getServerAccessSnapshot(): AccessPayload | null {
  return null;
}

export function setCachedAccess(access: AccessPayload | null) {
  memory = access;
  writeStorage(access);
  if (access && typeof window !== 'undefined') {
    // Lazy import avoids circular dependency with workspace.ts
    void import('@/lib/workspace').then(({ syncWorkspaceWithAccess }) => {
      syncWorkspaceWithAccess(access);
    });
  }
  notify();
}

export function clearAccessCache(options?: { silent?: boolean }) {
  memory = null;
  inflight = null;
  writeStorage(null);
  if (!options?.silent) notify();
}

export function accessPermissions(access: AccessPayload | null | undefined): string[] {
  if (!access) return [];
  return access.permissions || access.codes || [];
}

export async function fetchAccess(force = false): Promise<AccessPayload | null> {
  const cached = getCachedAccess();
  // Payloads without platformCodes are stale (pre-workspace ACL) — always refetch
  const cacheUsable =
    !!cached &&
    Array.isArray(cached.platformCodes) &&
    (cached.platformCodes.length > 0 ||
      cached.permissions?.length ||
      cached.codes?.length ||
      cached.businesses?.length);

  if (!force && cacheUsable) {
    if (!inflight) {
      inflight = apiClient
        .get<{ success: boolean; data: AccessPayload }>('/me/access')
        .then((res) => {
          const access = res.data || null;
          setCachedAccess(access);
          return access;
        })
        .catch(() => getCachedAccess())
        .finally(() => {
          inflight = null;
        });
    }
    return cached;
  }

  if (inflight) return inflight;

  inflight = apiClient
    .get<{ success: boolean; data: AccessPayload }>('/me/access')
    .then((res) => {
      const access = res.data || null;
      setCachedAccess(access);
      return access;
    })
    .catch(() => getCachedAccess())
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export async function prefetchAccess(): Promise<AccessPayload | null> {
  const access = await fetchAccess(true);
  if (access) setCachedAccess(access);
  return access;
}
