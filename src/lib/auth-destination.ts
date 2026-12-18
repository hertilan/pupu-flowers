export function authDestination(role?: string) {
  const target = new URLSearchParams(window.location.search).get('next');
  const allowed = ['/checkout', '/booking', '/tracking', '/dashboard', '/dashboard/shop', '/newsletter', '/corporate-subscriptions', '/gallery-reviews'];
  if (target && allowed.includes(target)) return target;
  return role === 'ADMIN' ? '/dashboard' : '/shop';
}
