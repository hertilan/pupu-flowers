/**
 * Developer ACL catalog.
 * Add a feature group when you ship a feature. Admin can only assign these codes.
 *
 * Convention: FEATURE_ACTION
 * - FEATURE_PATH  → can see the feature route in the sidebar / open the page
 * - FEATURE_VIEW  → can see content within the feature
 * - FEATURE_CREATE / FEATURE_EDIT / FEATURE_DELETE → actions
 */
export const appAcl = [
  {
    group: 'DASHBOARD',
    label: 'Dashboard',
    permissions: ['DASHBOARD_PATH', 'DASHBOARD_VIEW'] as const,
  },
  {
    group: 'BUSINESSES',
    label: 'Businesses',
    permissions: [
      'BUSINESSES_PATH',
      'BUSINESSES_VIEW',
      'BUSINESSES_CREATE',
      'BUSINESSES_EDIT',
      'BUSINESSES_DELETE',
    ] as const,
  },
  {
    group: 'USERS',
    label: 'Users',
    permissions: [
      'USERS_PATH',
      'USERS_VIEW',
      'USERS_CREATE',
      'USERS_EDIT',
      'USERS_DELETE',
    ] as const,
  },
  {
    group: 'ROLES',
    label: 'Roles',
    permissions: [
      'ROLES_PATH',
      'ROLES_VIEW',
      'ROLES_CREATE',
      'ROLES_EDIT',
      'ROLES_DELETE',
      'ROLES_ASSIGN',
    ] as const,
  },
  {
    group: 'BUSINESS',
    label: 'Business profile',
    permissions: ['BUSINESS_PATH', 'BUSINESS_VIEW', 'BUSINESS_EDIT'] as const,
  },
  {
    group: 'BRANCHES',
    label: 'Branches',
    permissions: [
      'BRANCHES_PATH',
      'BRANCHES_VIEW',
      'BRANCHES_CREATE',
      'BRANCHES_EDIT',
      'BRANCHES_DELETE',
      'BRANCHES_SWITCH',
    ] as const,
  },
  {
    group: 'CLIENTS',
    label: 'Customers',
    permissions: [
      'CLIENTS_PATH',
      'CLIENTS_VIEW',
      'CLIENTS_CREATE',
      'CLIENTS_EDIT',
      'CLIENTS_DELETE',
    ] as const,
  },
  {
    group: 'STAFF',
    label: 'Staff',
    permissions: [
      'STAFF_PATH',
      'STAFF_VIEW',
      'STAFF_CREATE',
      'STAFF_EDIT',
      'STAFF_DELETE',
    ] as const,
  },
  {
    group: 'SETTINGS',
    label: 'Settings',
    permissions: ['SETTINGS_PATH', 'SETTINGS_VIEW', 'SETTINGS_EDIT'] as const,
  },
] as const;

export function aclGroupLabel(group: string): string {
  const match = appAcl.find((g) => g.group === group);
  return match?.label ?? group;
}
