'use client';

import { useState, type FormEvent } from 'react';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCreateUser, useDeleteUser, useUsers } from '@/hooks/useUsers';
import { ROLES } from '@/config/constants';

export default function UsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'USER'>(ROLES.USER);

  const { data, isLoading } = useUsers(page, 20, search || undefined);
  const createUser = useCreateUser();
  const deleteUser = useDeleteUser();

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    await createUser.mutateAsync({ name, email, password, phone, role });
    setName('');
    setEmail('');
    setPassword('');
    setPhone('');
    setShowCreate(false);
  };

  const users = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Users</h1>
            <p className="text-muted-foreground">Manage Pupu Flowers user accounts.</p>
          </div>
          <Button onClick={() => setShowCreate(true)}>
            Add User
          </Button>
        </div>

        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Create User</DialogTitle>
              <DialogDescription>Add a new customer or administrator account.</DialogDescription>
            </DialogHeader>
            <form className="grid gap-4 md:grid-cols-2 pt-2" onSubmit={handleCreate}>
              <div className="space-y-2">
                <Label htmlFor="user-name">Full Name</Label>
                <Input id="user-name" value={name} onChange={e => setName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="user-email">Email</Label>
                <Input id="user-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="user-password">Password</Label>
                <Input id="user-password" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="user-phone">Phone (optional)</Label>
                <Input id="user-phone" value={phone} onChange={e => setPhone(e.target.value)} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="user-role">Role</Label>
                <select
                  id="user-role"
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={role}
                  onChange={e => setRole(e.target.value as 'ADMIN' | 'USER')}
                >
                  <option value={ROLES.USER}>USER</option>
                  <option value={ROLES.ADMIN}>ADMIN</option>
                </select>
              </div>
              <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
                <Button type="submit" disabled={createUser.isPending}>
                  {createUser.isPending ? 'Creating…' : 'Create User'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle>Accounts</CardTitle>
            <Input
              placeholder="Search by name or email…"
              className="max-w-xs"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
            />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading users…</p>
            ) : !users.length ? (
              <p className="text-sm text-muted-foreground">No users found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2 pr-4">Role</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(user => (
                      <tr key={user.id} className="border-b">
                        <td className="py-3 pr-4 font-medium">{user.name}</td>
                        <td className="py-3 pr-4">{user.email}</td>
                        <td className="py-3 pr-4">{user.role}</td>
                        <td className="py-3">
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={deleteUser.isPending}
                            onClick={() => deleteUser.mutate(user.id)}
                          >
                            Delete
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {pagination && pagination.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between text-sm">
                <span>Page {pagination.page} of {pagination.totalPages}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
