'use client';

import {
  createContext,
  createElement,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Permission } from '@/types/acl/permissions';
import { groupsFromPermissions } from '@/types/acl/permissions';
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

type PermissionsContextValue = {
  permissions: string[];
  grantable: string[];
  groups: ReturnType<typeof groupsFromPermissions>;
  isRoot: boolean;
  isAdmin: boolean;
  /** True until cache is read and (if empty) network fetch finishes */
  loading: boolean;
  businessId: string | null;
  can: (...required: Permission[] | string[]) => boolean;
  canAll: (...required: Permission[] | string[]) => boolean;
};

const empty: PermissionsContextValue = {
  permissions: [],
  grantable: [],
  groups: [],
  isRoot: false,
  isAdmin: false,
  loading: true,
  businessId: null,
  can: () => false,
  canAll: () => false,
};

const PermissionsContext = createContext<PermissionsContextValue>(empty);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState<AccessPayload | null>(() =>
    typeof window !== 'undefined' ? getCachedAccess() : null,
  );
  const [businessId, setBusinessId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? getWorkspace().businessId : null,
  );
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    const cached = getCachedAccess();
    setAccess(cached);
    setBusinessId(getWorkspace().businessId);
    const unsubAccess = subscribeAccess(() => {
      setAccess(getCachedAccess());
      setBusinessId(getWorkspace().businessId);
    });
    const unsubWorkspace = subscribeWorkspace(() => setBusinessId(getWorkspace().businessId));

    const hasPerms = !!(
      cached?.permissions?.length ||
      cached?.codes?.length ||
      cached?.businesses?.length
    );
    if (hasPerms) {
      setLoading(false);
      void fetchAccess();
    } else {
      void fetchAccess()
        .then((data) => {
          if (data) setAccess(data);
        })
        .finally(() => setLoading(false));
    }

    return () => {
      unsubAccess();
      unsubWorkspace();
    };
  }, []);

  const value = useMemo<PermissionsContextValue>(() => {
    const permissions = effectivePermissions(access, businessId);
    const grantable = access?.grantable || permissions;
    const isRoot = !!access?.isRoot || !!access?.allAccess;
    const isAdmin = !!access?.isAdmin;
    return {
      permissions,
      grantable,
      groups: groupsFromPermissions(permissions),
      isRoot,
      isAdmin,
      loading,
      businessId,
      can: (...required: Permission[] | string[]) => {
        if (isRoot) return true;
        // Platform ADMIN is not a free pass — only assigned role permissions count
        return required.some((p) => permissions.includes(p));
      },
      canAll: (...required: Permission[] | string[]) => {
        if (isRoot) return true;
        return required.every((p) => permissions.includes(p));
      },
    };
  }, [access, businessId, loading]);

  return createElement(PermissionsContext.Provider, { value }, children);
}

export function usePermissions() {
  return useContext(PermissionsContext);
}
