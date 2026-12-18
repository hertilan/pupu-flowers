'use client';

import { ReactNode, Suspense, useState } from 'react';
import DashboardSidebar from './DashboardSidebar';
import DashboardHeader from './DashboardHeader';
import { PermissionsProvider } from '@/hooks/usePermissions';

interface DashboardLayoutProps {
  children: ReactNode;
  /** @deprecated Page titles live in page content; kept for call-site compatibility */
  title?: string;
  /** Kept for call-site compatibility — sidebar reads access cache itself */
  links?: unknown;
  appName?: string;
  appTagline?: string;
  showSearch?: boolean;
}

const DashboardLayout = ({
  children,
  appName,
  appTagline,
  showSearch = true,
}: DashboardLayoutProps) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <PermissionsProvider>
      <div className="min-h-screen bg-background flex">
        <Suspense fallback={null}>
          <DashboardSidebar
            appName={appName}
            appTagline={appTagline}
            collapsed={sidebarCollapsed}
            onToggleCollapse={setSidebarCollapsed}
          />
        </Suspense>
        <div
          className={`flex-1 min-h-screen transition-all duration-300 ${
            sidebarCollapsed ? 'ml-16' : 'ml-64'
          }`}
        >
          <DashboardHeader showSearch={showSearch} />
          <main className="p-6">{children}</main>
        </div>
      </div>
    </PermissionsProvider>
  );
};

export default DashboardLayout;
