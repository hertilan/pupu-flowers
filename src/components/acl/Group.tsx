'use client';

import type { FC, ReactNode } from 'react';
import { appAcl } from '@/constants/acl';
import type { AclGroup } from '@/types/acl/permissions';
import { usePermissions } from '@/hooks/usePermissions';
import Forbidden from '@/components/acl/Forbidden';

interface Props {
  /** Feature groups — allowed if user has any permission in any of these groups */
  allowedGroups: AclGroup[];
  showError?: boolean;
  children?: ReactNode;
}

const Group: FC<Props> = ({ allowedGroups, children, showError }) => {
  const { permissions, isRoot, loading } = usePermissions();
  if (loading) return null;

  const userGroups = appAcl
    .filter((acl) => acl.permissions.some((p) => permissions.includes(p)))
    .map((acl) => acl.group);

  const isAllowed =
    isRoot ||
    allowedGroups.length === 0 ||
    allowedGroups.some((g) => userGroups.includes(g));

  return (
    <>
      {isAllowed && children}
      {!isAllowed && showError && <Forbidden />}
    </>
  );
};

export default Group;
