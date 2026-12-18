'use client';

import { useQuery } from '@tanstack/react-query';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiClient } from '@/lib/api-client';

type RoleRow = {
  id: string;
  key?: string;
  name: string;
  description?: string | null;
  permissions?: string[];
};

export default function RolesPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['roles'],
    queryFn: () => apiClient.get<{ data?: RoleRow[] } | RoleRow[]>('/roles'),
  });

  const roles: RoleRow[] = Array.isArray(data) ? data : data?.data ?? [];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Roles & Permissions</h1>
          <p className="text-muted-foreground">Access control roles configured for Pupu Flowers.</p>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading roles…</p>
        ) : error ? (
          <p className="text-sm text-destructive">{error instanceof Error ? error.message : 'Unable to load roles.'}</p>
        ) : !roles.length ? (
          <p className="text-sm text-muted-foreground">No roles configured.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {roles.map(role => (
              <Card key={role.id}>
                <CardHeader>
                  <CardTitle>{role.name}</CardTitle>
                  {role.description && <CardDescription>{role.description}</CardDescription>}
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground">
                    {Array.isArray(role.permissions) && role.permissions.length
                      ? `${role.permissions.length} permissions assigned`
                      : 'No custom permissions'}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
