import { apiClient } from '@/lib/api-client';
import { clearAccessCache } from '@/lib/access-cache';
import { clearWorkspace } from '@/lib/workspace';

/**
 * Leave the dashboard in one step: don't empty the sidebar before navigation.
 * Cache is cleared silently, then route changes; API logout runs in the background.
 */
export function logoutToLogin(navigate: (href: string) => void) {
  clearAccessCache({ silent: true });
  clearWorkspace({ silent: true });
  navigate('/login');
  void apiClient.logout().catch(() => undefined);
}
