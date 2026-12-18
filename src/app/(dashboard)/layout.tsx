'use client';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  // This layout wraps all dashboard routes but doesn't add any UI
  // Each dashboard page (super-admin, admin, organizer, observer, candidate) 
  // manages its own layout using the DashboardLayout component
  return <>{children}</>;
}
