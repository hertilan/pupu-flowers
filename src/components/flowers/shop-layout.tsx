'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowUpRight, Flower2, LayoutDashboard, LogOut, Menu, Minus, Plus, Search, ShoppingBag, User, X } from 'lucide-react';
import { useShop } from './shop-context';
import { money } from '@/lib/flowers/types';
import { siteConfig } from '@/config/site.config';
export const flowerLinks = [
  ['/', 'Home', 'Ahabanza'], ['/shop', 'Shop', 'Gura indabo'], ['/weddings-events', 'Weddings & Events', 'Ubukwe n’ibirori'],
  ['/corporate-subscriptions', 'Corporate & Subscriptions', 'Ibigo no kwiyandikisha'], ['/funeral-sympathy', 'Funeral & Sympathy', 'Gushyingura no kwihanganisha'],
  ['/booking', 'Booking', 'Gufata gahunda'], ['/delivery', 'Delivery Information', 'Kugeza indabo'], ['/about', 'About Us', 'Abo turi'],
  ['/gallery-reviews', 'Gallery & Reviews', 'Amafoto n’ibitekerezo'], ['/blog', 'Blog', 'Amakuru'], ['/contact', 'Contact', 'Twandikire'],
] as const;
export function ShopLayout({ children }: { children: ReactNode }) {
  const shop = useShop(); const pathname = usePathname(); const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  return <div className="flower-home shop-shell">
    <a className="skip-link" href="#main-content">{shop.t('Skip to content', 'Jya ku bikubiyemo')}</a>
    <div className="fixed-navigation"><div className="announcement">{shop.t('A little love, delivered. · Fresh flowers. Beautiful moments.', 'Urukundo mu ndabo. · Indabo nziza, ibihe byiza.')}</div>
      <header className="site-header"><Link href="/" className="wordmark" aria-label="Pupu Flowers home" style={{ display: 'inline-flex', alignItems: 'center', paddingRight: 0 }}><img src="/brand/pupu-logo.png" alt="Pupu Flowers" style={{ height: 64, width: 'auto', objectFit: 'contain', display: 'block' }} /></Link>
        <nav className="desktop-nav" aria-label="Main navigation">{[flowerLinks[1], flowerLinks[2], flowerLinks[5], flowerLinks[7]].map(([href,en,rw]) => <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>{shop.t(en,rw)}</Link>)}</nav>
        <div className="header-actions"><button className="icon-button" onClick={() => shop.setLanguage(shop.language === 'en' ? 'rw' : 'en')} aria-label={shop.language === 'en' ? 'Hindura ururimi mu Kinyarwanda' : 'Switch to English'}>{shop.language === 'en' ? 'RW' : 'EN'}</button><Link href="/shop?q=" className="icon-button" aria-label="Search flowers"><Search size={20}/></Link>
          <button className="bag-button" ref={shop.bagRef} onClick={() => shop.setCartOpen(true)} aria-label={`Open shopping bag, ${shop.count} items`}><ShoppingBag size={19}/><span className="desktop-bag-label">{shop.t('Bag','Igikapu')}</span><span className="bag-count">{shop.count}</span></button>
          {(shop.user?.role === 'ADMIN' || shop.user?.role === 'SUPER_ADMIN') && (
            <Link href="/dashboard" className="icon-button" aria-label={shop.t('Dashboard', 'Ubuyobozi')} title={shop.t('Dashboard', 'Ubuyobozi')} style={{ width: 'auto', paddingInline: 10, gap: 6, fontSize: 13, fontWeight: 500, color: 'var(--flower-primary)' }}>
              <LayoutDashboard size={17} />
              <span className="desktop-bag-label">{shop.t('Dashboard', 'Ubuyobozi')}</span>
            </Link>
          )}
          {shop.user ? (
            <Link href="/tracking" className="icon-button" aria-label={shop.t('My orders & bookings', 'Ibyo natumije')} title={shop.user.name || shop.user.email} style={{ width: 'auto', paddingInline: 8, gap: 6, fontSize: 13, fontWeight: 500 }}>
              <User size={18} />
              <span className="desktop-bag-label">{(shop.user.name || shop.user.email).split(' ')[0]}</span>
            </Link>
          ) : (
            <Link href={pathname && pathname !== '/' ? `/login?next=${encodeURIComponent(pathname)}` : '/login'} className="icon-button" aria-label={shop.t('Sign in', 'Injira')} title={shop.t('Sign in', 'Injira')}>
              <User size={18} />
            </Link>
          )}
          <button className="icon-button" aria-label="Open all pages" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
        </div></header>
      {menuOpen && <nav className="flower-menu" aria-label="All pages">
        {flowerLinks.map(([href,en,rw]) => <Link key={href} href={href} onClick={() => setMenuOpen(false)}>{shop.t(en,rw)} <ArrowUpRight size={16}/></Link>)}
        <Link href="/tracking" onClick={() => setMenuOpen(false)}>{shop.t('My orders & bookings','Ibyo natumije n’amahugurwa')}</Link>
        {shop.user ? (
          <>
            {(shop.user.role === 'ADMIN' || shop.user.role === 'SUPER_ADMIN') && <Link href="/dashboard" onClick={() => setMenuOpen(false)}>{shop.t('Administration','Ubuyobozi')}</Link>}
            <button type="button" className="text-link" onClick={() => { setMenuOpen(false); void shop.logout(); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'flex-start', padding: '10px 0' }}>
              <LogOut size={15} /> {shop.t('Sign out', 'Sohoka')} ({shop.user.name || shop.user.email})
            </button>
          </>
        ) : (
          <Link href={`/login?next=${encodeURIComponent(pathname || '/')}`} onClick={() => setMenuOpen(false)}>{shop.t('Sign in','Injira')}</Link>
        )}
      </nav>}
    </div>
    <div id="main-content">{children}</div>
    <footer className="flower-footer"><div><Link href="/" className="wordmark" style={{ display: 'inline-flex', alignItems: 'center', paddingRight: 0 }}><img src="/brand/pupu-logo.png" alt="Pupu Flowers" style={{ height: 72, width: 'auto', objectFit: 'contain', display: 'block' }} /></Link><p>{shop.t('Beautiful flowers. Real feelings.','Indabo nziza. Amarangamutima nyayo.')}</p></div><nav aria-label="Footer navigation">{flowerLinks.slice(1).map(([href,en,rw]) => <Link key={href} href={href}>{shop.t(en,rw)}</Link>)}</nav><nav aria-label="Account and policies"><Link href="/tracking">{shop.t('My orders & bookings','Ibyo natumije n’amahugurwa')}</Link><Link href="/newsletter">Newsletter</Link><Link href="/offers">{shop.t('Offers','Amaturo yihariye')}</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/returns">Returns & cancellations</Link>{shop.user ? (<>{(shop.user.role === 'ADMIN' || shop.user.role === 'SUPER_ADMIN') && <Link href="/dashboard">{shop.t('Administration','Ubuyobozi')}</Link>}<button type="button" className="text-link" onClick={() => void shop.logout()} style={{ textAlign: 'left' }}>{shop.t('Sign out','Sohoka')}</button></>) : (<Link href="/login">{shop.t('Sign in','Injira')}</Link>)}</nav><small>© {new Date().getFullYear()} Pupu Flowers</small></footer>
    {siteConfig.contact.whatsapp && <a className="flower-whatsapp" href={`https://wa.me/${siteConfig.contact.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>}
    <Dialog.Root open={shop.cartOpen} onOpenChange={shop.setCartOpen}><Dialog.Portal><Dialog.Overlay className="modal-overlay flower-theme"/><Dialog.Content className="cart-dialog flower-theme"><div className="cart-heading"><Dialog.Title>{shop.t('Your flower bag','Igikapu cy’indabo')}</Dialog.Title><Dialog.Close className="icon-button" aria-label="Close bag"><X/></Dialog.Close></div><Dialog.Description className="cart-description">{shop.t('Delivery charges are calculated at checkout.','Amafaranga yo kugeza indabo abarwa urangije guhaha.')}</Dialog.Description>
      {!shop.count ? <div className="empty-cart"><Flower2 size={60}/><h3>{shop.t('Room for a little happiness.','Hari umwanya w’ibyishimo.')}</h3><Dialog.Close asChild><Link className="primary-button" href="/shop">{shop.t('Discover the flowers','Reba indabo')}</Link></Dialog.Close></div> : <><div className="cart-items">{shop.lines.map(line => { const product = shop.products.find(p => p.id === line.productId && !p.preview); const customNote = [line.presentation === 'gift-boxed' ? shop.t('Gift-boxed', 'Mu isanduku y’impano') : line.presentation === 'signature' ? shop.t('Signature tie', 'Isanzwe') : '', line.wrap ? (line.wrap === 'blush' ? shop.t('Blush silk wrap', 'Impapuro za roza') : shop.t('Ivory linen wrap', 'Impapuro zera')) : ''].filter(Boolean).join(' · '); return <div className="cart-item" key={line.productId}>{product && <img src={product.image} alt={product.name} width={100} height={100}/>}<div className="cart-item-copy"><h3>{product?.name || 'Unavailable product'}</h3><span>{product ? money(product.price) : 'Remove this item to continue'}</span>{customNote && <small style={{ display: 'block', marginTop: 4, color: 'var(--flower-ink-soft)', fontSize: 11 }}>{customNote}</small>}<div className="quantity-control"><button aria-label={`Remove one ${product?.name || 'item'}`} onClick={() => shop.change(line.productId,-1)}><Minus size={14}/></button><span>{line.quantity}</span><button disabled={!product || line.quantity >= (product.madeToOrder ? 20 : Math.min(20,product.stock))} aria-label={`Add one ${product?.name || 'item'}`} onClick={() => shop.change(line.productId,1)}><Plus size={14}/></button></div><button className="text-link" onClick={() => shop.change(line.productId,-line.quantity)}>{shop.t('Remove','Kuramo')}</button></div></div>; })}</div><div className="cart-summary"><strong>{money(shop.total)}</strong><Dialog.Close asChild><Link className="primary-button" href="/checkout">{shop.t('Continue to checkout','Komeza kwishyura')}</Link></Dialog.Close></div></>}
    </Dialog.Content></Dialog.Portal></Dialog.Root>
  </div>;
}
