'use client';

import { useEffect, useState } from 'react';
import { Bell, LogOut, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { logoutToLogin } from '@/lib/logout';
import ThemeToggle from '@/components/ThemeToggle';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { apiClient } from '@/lib/api-client';

interface DashboardHeaderProps {
  showSearch?: boolean;
  showNotifications?: boolean;
}

const DashboardHeader = ({
  showSearch = true,
  showNotifications = false,
}: DashboardHeaderProps) => {
  const router = useRouter();
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');

  useEffect(() => {
    let active = true;
    apiClient.get<{ data: { name: string; email: string } }>('/profile').then(result => {
      if (active) { setUserName(result.data.name); setUserEmail(result.data.email); }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const handleLogout = () => {
    logoutToLogin((href) => router.replace(href));
  };

  const initials = userName
    ? userName
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'U';

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b bg-card/80 px-6 backdrop-blur-md">
      <div className="flex min-w-0 flex-1 items-center gap-3" />

      <div className="flex items-center gap-3">
        {showSearch && (
          <div className="relative hidden md:block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search..."
              className="w-56 bg-secondary/50 pl-9 lg:w-64"
              suppressHydrationWarning
            />
          </div>
        )}

        {showNotifications && (
          <Button variant="ghost" size="icon" className="relative" suppressHydrationWarning>
            <Bell className="h-5 w-5" />
            <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-destructive" />
          </Button>
        )}

        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2" suppressHydrationWarning>
              <div
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-sm font-medium text-primary',
                )}
              >
                {initials}
              </div>
              <span className="hidden font-medium md:block">{userName || 'User'}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <p className="font-medium">{userName || 'User'}</p>
              <p className="text-sm text-muted-foreground">{userEmail || 'user@example.com'}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push('/dashboard/settings')}>
              Profile Settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/contact')}>
              Help & Support
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive">
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};

export default DashboardHeader;
