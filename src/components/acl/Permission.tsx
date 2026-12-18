'use client';

import type { FC, ReactNode } from 'react';
import type { Permission as Permissions } from '@/types/acl/permissions';
import { usePermissions } from '@/hooks/usePermissions';
import Forbidden from '@/components/acl/Forbidden';

interface Props {
  /** User needs at least one of these */
  permissions: Permissions[] | string[];
  showError?: boolean;
  children?: ReactNode;
}

/** Hide children unless the user has at least one listed permission (or is root). */
const Permission: FC<Props> = ({ permissions, children, showError }) => {
  const { can, loading } = usePermissions();

  // Never flash "Access denied" while access is still loading (e.g. hard refresh)
  if (loading) return null;

  const isAllowed = can(...permissions);

  return (
    <>
      {isAllowed && children}
      {!isAllowed && showError && <Forbidden />}
    </>
  );
};

export default Permission;
