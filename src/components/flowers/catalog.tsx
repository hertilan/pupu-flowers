'use client';
import { localLabel } from '@/lib/flowers/locale';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type MouseEvent } from 'react';
import { ArrowUpRight, Box, Check, Heart, Leaf, Minus, Plus, Rotate3D, Sparkles, Truck, ZoomIn, ZoomOut } from 'lucide-react';
import { useShop } from './shop-context';
import { money, type PresentationChoice, type Product, type WrapChoice } from '@/lib/flowers/types';
import { occasions } from '@/lib/flowers/validation';
export function ProductCard({ product }: { product: Product }) {
  const shop = useShop();
  const name = shop.language === 'rw' && product.nameRw ? product.nameRw : product.name;
  return <article className="product-card"><div className="product-photo"><Link className="product-view" href={`/flowers/${product.slug}`}><img src={product.image} alt={name} width={700} height={700} loading="lazy"/></Link>{product.preview && <span className="product-badge">{shop.t('INSPIRATION','ICYITEGEREREZO')}</span>}<button className="favorite-button" aria-label={`Save ${name}`} aria-pressed={shop.saved.includes(product.id)} onClick={() => shop.toggleSave(product.id)}><Heart size={18}/></button><button className="quick-add" aria-label={`Add ${name} to bag`} disabled={product.preview || (!product.madeToOrder && product.stock < 1)} onClick={e => shop.add(product,e)}><Plus size={18}/></button></div><div className="product-title-row"><Link href={`/flowers/${product.slug}`}>{name}</Link><span>{product.preview ? shop.t('Enquire','Twandikire') : money(product.price)}</span></div><p className="product-note">{shop.language === 'rw' && product.descriptionRw ? product.descriptionRw : product.description}</p>{!product.preview && <small>{product.madeToOrder ? shop.t('Made to order','Zitegurwa zisabwe') : product.stock ? shop.t('Available','Zirahari') : shop.t('Sold out','Zashize')}</small>}</article>;
}
export function Catalog({ occasion }: { occasion?: string }) {
  const shop = useShop(), params = useSearchParams(), router = useRouter();
  const q = params.get('q') || '', active = occasion || params.get('occasion') || '';
  const isKwibuka = active === 'Kwibuka';
  const isSolemn = isKwibuka || active === 'Funeral & sympathy' || active === 'Funeral wreaths';
  const subtitle = isKwibuka
    ? shop.t('Dignified arrangements in remembrance, honour, and solidarity.', 'Indabo z’icyubahiro zo kwibuka, kunamira no kwifatanya.')
    : isSolemn
      ? shop.t('Respectful floral tributes for remembrance and sympathy.', 'Indabo z’icyubahiro zo gufata mu mugongo no kunamira.')
      : shop.t('For the big days and the little everyday moments.', 'Ku minsi mikuru no mu bihe byiza bya buri munsi.');
  const occasionsHeading = isSolemn
    ? shop.t('Browse by occasion', 'Reba ibihe bitandukanye')
    : shop.t('Every reason to celebrate.', 'Impamvu zose zo kwishima.');
  const products = shop.products.filter(p => (!active || p.occasions.includes(active)) && `${p.name} ${p.nameRw} ${p.description}`.toLowerCase().includes(q.toLowerCase()));
  const filter = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key,value); else next.delete(key); router.replace(`?${next}`, { scroll:false }); };
  return <main className="flower-page"><span className="eyebrow">PUPU FLOWERS</span><h1>{occasion ? localLabel(occasion, shop.language) : shop.t('Find your flowers.','Hitamo indabo zawe.')}</h1><p className="lead">{subtitle}</p><div className="flower-toolbar"><input className="flower-filter" aria-label="Search flowers" placeholder={shop.t('Search flowers…','Shaka indabo…')} value={q} onChange={e => filter('q',e.target.value)}/>{!occasion && <select className="flower-filter" aria-label="Filter by occasion" value={active} onChange={e => filter('occasion',e.target.value)}><option value="">{shop.t('Every occasion','Ibihe byose')}</option>{occasions.map(o => <option key={o} value={o}>{localLabel(o,shop.language)}</option>)}</select>}</div>{shop.loading ? <p role="status">{shop.t('Loading collection…','Turimo gushaka indabo…')}</p> : <><p role="status">{shop.catalogError || (shop.products.some(p => p.preview) ? shop.t('Floral inspiration. Contact us for availability and prices.','Ingero z’indabo. Twandikire umenye izihari n’ibiciro.') : '')}</p><div className="product-grid">{products.map(p => <ProductCard key={p.id} product={p}/>)}</div>{!products.length && <p>{shop.t('No arrangements match this selection. Contact us for a personal request.','Nta ndabo zihuye n’ibyo wahisemo. Twandikire ibyo wifuza.')}</p>}</>}<h2>{occasionsHeading}</h2>{occasions.map(o => <Link key={o} className="flower-chip" href={`/occasions/${encodeURIComponent(o.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,''))}`}>{localLabel(o,shop.language)}</Link>)}</main>;
}
export function ProductDetail({ slug }: { slug: string }) {
  const shop = useShop();
  const [quantity, setQuantity] = useState(1);
  const [viewMode, setViewMode] = useState<'studio' | 'tilt' | 'zoom'>('studio');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, ox: 50, oy: 35 });
  const [wrap, setWrap] = useState<WrapChoice>('ivory');
  const [presentation, setPresentation] = useState<PresentationChoice>('signature');
  const [justAdded, setJustAdded] = useState(false);

  const product = shop.products.find(p => p.slug === slug);
  if (shop.loading) return <main className="shop-page"><p role="status">{shop.t('Loading flowers…','Turimo gushaka indabo…')}</p></main>;
  if (!product) {
    return (
      <main className="shop-page empty-checkout">
        <span className="eyebrow">PUPU FLOWERS</span>
        <h1>{shop.t('Bouquet not found', 'Indabo ntizabonetse')}</h1>
        <p>{shop.t('This arrangement may have been archived or moved.', 'Izi ndabo zishobora kuba zitakiri mu bubiko.')}</p>
        <Link className="primary-button" href="/shop">{shop.t('Browse flowers', 'Reba indabo')}</Link>
      </main>
    );
  }

  const name = shop.language === 'rw' && product.nameRw ? product.nameRw : product.name;
  const description = shop.language === 'rw' && product.descriptionRw ? product.descriptionRw : product.description;
  const inStockOrMadeToOrder = Boolean(product.madeToOrder || product.stock > 0);
  const maxQty = product.madeToOrder ? 20 : Math.max(1, Math.min(20, product.stock));
  const isZoomed = viewMode === 'zoom';
  const isTilt = viewMode === 'tilt';

  const handlePointerMove = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    if (isTilt) {
      setTilt({ rx: (0.5 - py) * 14, ry: (px - 0.5) * 16, ox: px * 100, oy: py * 100 });
    } else if (isZoomed) {
      setTilt(prev => ({ ...prev, ox: px * 100, oy: py * 100 }));
    }
  };

  const resetPointer = () => {
    if (isTilt) setTilt({ rx: 0, ry: 0, ox: 50, oy: 35 });
  };

  const handleAdd = (e: MouseEvent<HTMLButtonElement>) => {
    shop.add(product, e, quantity, { wrap, presentation });
    setJustAdded(true);
  };

  const related = shop.products
    .filter(p => p.id !== product.id)
    .sort((a, b) => {
      const aMatch = a.occasions.filter(o => product.occasions.includes(o)).length;
      const bMatch = b.occasions.filter(o => product.occasions.includes(o)).length;
      return bMatch - aMatch;
    })
    .slice(0, 3);

  const occasionHref = (o: string) => `/occasions/${encodeURIComponent(o.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''))}`;

  return (
    <main className="shop-page product-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">{shop.t('Home', 'Ahabanza')}</Link>
        <span aria-hidden="true">/</span>
        <Link href="/shop">{shop.t('The collection', 'Indabo zacu')}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{name}</span>
      </nav>

      <div className="product-detail-grid">
        <div className="product-gallery">
          <div className="gallery-stage">
            <button
              type="button"
              className={`gallery-main ${isZoomed ? 'zoomed' : ''} ${isTilt ? 'tilt-active' : ''}`}
              style={isTilt ? { transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)` } : undefined}
              onClick={() => setViewMode(isZoomed ? 'studio' : 'zoom')}
              onMouseMove={handlePointerMove}
              onMouseLeave={resetPointer}
              aria-label={isZoomed ? shop.t('Reset zoom', 'Subiza ifoto uko yari iri') : shop.t('Zoom flower photograph', 'Kura ifoto uyirebe hafi')}
              aria-pressed={isZoomed}
            >
              <img
                src={product.image}
                alt={name}
                width={700}
                height={800}
                style={isZoomed ? { transformOrigin: `${tilt.ox.toFixed(1)}% ${tilt.oy.toFixed(1)}%` } : undefined}
              />
              <span className="gallery-zoom">
                {isZoomed ? <ZoomOut size={15} /> : isTilt ? <Rotate3D size={15} /> : <ZoomIn size={15} />}
                <span>
                  {isZoomed
                    ? shop.t('Move pointer to inspect petals · Click to reset', 'Nyeganyeza ukureba hafi · Kanda usubizeho')
                    : isTilt
                      ? shop.t('3D Perspective active · Move pointer to tilt', 'Uburyo bwa 3D burakora · Nyeganyeza')
                      : shop.t('Click to zoom in on stem details', 'Kanda urebe indabo hafi')}
                </span>
              </span>
            </button>
          </div>

          <div className="gallery-view-modes" role="group" aria-label={shop.t('Image viewing mode', 'Uburyo bwo kureba ifoto')}>
            <button type="button" aria-pressed={viewMode === 'studio'} onClick={() => setViewMode('studio')}>
              <Sparkles size={14} /> {shop.t('Studio view', 'Ifoto isanzwe')}
            </button>
            <button type="button" aria-pressed={viewMode === 'tilt'} onClick={() => setViewMode('tilt')}>
              <Rotate3D size={14} /> {shop.t('3D perspective', '3D')}
            </button>
            <button type="button" aria-pressed={viewMode === 'zoom'} onClick={() => setViewMode('zoom')}>
              <ZoomIn size={14} /> {shop.t('Close-up zoom', 'Kureba hafi')}
            </button>
          </div>

          <div className="gallery-caption">
            <Sparkles size={14} />
            <span>{product.note || shop.t('Hand-tied to order in Kigali', 'Zitegurwa i Kigali uko uzisabye')}</span>
            <span>KIGALI STUDIO</span>
          </div>
          <p className="gallery-note">
            {shop.t(
              'Seasonal stems may vary slightly while preserving the colour palette and fullness of your bouquet.',
              'Amoko y’indabo ashobora guhinduka gake bitewe n’igihe, ariko amabara n’ubwiza bigakomeza.'
            )}
          </p>
        </div>

        <div className="product-detail-copy">
          <span className="eyebrow">{shop.t('THOUGHTFULLY GATHERED', 'ZATEGURANYWE URUKUNDO')}</span>
          <div className="product-detail-heading">
            <h1>{name}</h1>
            <button
              type="button"
              className="favorite-button inline-favorite"
              aria-label={`Save ${name}`}
              aria-pressed={shop.saved.includes(product.id)}
              onClick={() => shop.toggleSave(product.id)}
            >
              <Heart size={18} />
            </button>
          </div>

          {product.occasions.length > 0 && (
            <p className="product-subtitle">{product.occasions.slice(0, 3).map(o => localLabel(o, shop.language)).join(' · ')}</p>
          )}

          <div className="price-availability">
            <span>{product.preview ? shop.t('Inspiration', 'Icyitegererezo') : money(product.price)}</span>
            <span className="availability">
              <Check size={13} />
              {product.preview
                ? shop.t('Enquire for pricing', 'Baza igiciro')
                : product.madeToOrder
                  ? shop.t('Made to order', 'Zitegurwa zisabwe')
                  : product.stock > 5
                    ? `${product.stock} ${shop.t('available', 'zirahari')}`
                    : product.stock > 0
                      ? shop.t(`Only ${product.stock} left`, `Hasigaye ${product.stock} gusa`)
                      : shop.t('Sold out', 'Zashize')}
            </span>
          </div>

          <p className="product-description">{description}</p>

          {product.occasions.length > 0 && (
            <div className="product-occasions" aria-label={shop.t('Suitable occasions', 'Ibihe bikwiye')}>
              {product.occasions.map(o => (
                <Link key={o} className="flower-chip" href={occasionHref(o)}>
                  {localLabel(o, shop.language)}
                </Link>
              ))}
            </div>
          )}

          {product.preview ? (
            <div className="flower-panel">
              <p>
                {shop.t(
                  'This arrangement is inspiration only. Contact our Kigali studio for seasonal availability and bespoke pricing.',
                  'Izi ndabo ni icyitegererezo. Twandikire umenye izihari n’ibiciro.'
                )}
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 16 }}>
                <Link className="primary-button" href="/contact">
                  {shop.t('Enquire about flowers', 'Baza iby’indabo')} <ArrowUpRight size={18} />
                </Link>
                <Link className="flower-chip" href="/shop">
                  {shop.t('Browse available bouquets', 'Reba indabo zihari')}
                </Link>
              </div>
            </div>
          ) : (
            <>
              <fieldset className="product-options">
                <legend>
                  {shop.t('Presentation', 'Uko zitegurwa')} <span>{shop.t('Included', 'Birimo')}</span>
                </legend>
                <div className="size-options">
                  <button
                    type="button"
                    className={`size-option ${presentation === 'signature' ? 'selected' : ''}`}
                    aria-pressed={presentation === 'signature'}
                    onClick={() => setPresentation('signature')}
                  >
                    <span>
                      <strong>{shop.t('Signature Hand-Tied', 'Zihambiriye neza')}</strong>
                      {presentation === 'signature' && <Check size={14} />}
                    </span>
                    <small>{shop.t('Wrapped in breathable paper with satin ribbon', 'Zifunze mu mpapuro zihumeka na riba')}</small>
                    <span>{money(product.price)}</span>
                  </button>
                  <button
                    type="button"
                    className={`size-option ${presentation === 'gift-boxed' ? 'selected' : ''}`}
                    aria-pressed={presentation === 'gift-boxed'}
                    onClick={() => setPresentation('gift-boxed')}
                  >
                    <span>
                      <strong>{shop.t('Gift-Boxed Keepsake', 'Mu isanduku y’impano')}</strong>
                      {presentation === 'gift-boxed' && <Check size={14} />}
                    </span>
                    <small>{shop.t('Presented upright with hydration wrap for travel', 'Ziteguye mu isanduku irinda amazi')}</small>
                    <span>{money(product.price)}</span>
                  </button>
                </div>
              </fieldset>

              <fieldset className="product-options">
                <legend>
                  {shop.t('Wrapping palette', 'Ibara ry’impapuro')} <span>{wrap === 'ivory' ? shop.t('Ivory Linen', 'Umweru') : shop.t('Blush Silk', 'Roza')}</span>
                </legend>
                <div className="wrap-options">
                  <button
                    type="button"
                    className={`wrap-option ${wrap === 'ivory' ? 'selected' : ''}`}
                    aria-pressed={wrap === 'ivory'}
                    onClick={() => setWrap('ivory')}
                  >
                    <span className="wrap-swatch ivory" aria-hidden="true" />
                    <span>{shop.t('Ivory Linen', 'Impapuro zera')}</span>
                  </button>
                  <button
                    type="button"
                    className={`wrap-option ${wrap === 'blush' ? 'selected' : ''}`}
                    aria-pressed={wrap === 'blush'}
                    onClick={() => setWrap('blush')}
                  >
                    <span className="wrap-swatch blush" aria-hidden="true" />
                    <span>{shop.t('Blush Silk', 'Impapuro za roza')}</span>
                  </button>
                </div>
              </fieldset>

              <div className="product-purchase-row">
                <div className="quantity-control product-quantity" aria-label={shop.t('Quantity', 'Umubare')}>
                  <button
                    type="button"
                    aria-label={shop.t('Decrease quantity', 'Gabanya umubare')}
                    disabled={quantity <= 1 || !inStockOrMadeToOrder}
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                  >
                    <Minus size={15} />
                  </button>
                  <span>{quantity}</span>
                  <button
                    type="button"
                    aria-label={shop.t('Increase quantity', 'Ongera umubare')}
                    disabled={quantity >= maxQty || !inStockOrMadeToOrder}
                    onClick={() => setQuantity(q => Math.min(maxQty, q + 1))}
                  >
                    <Plus size={15} />
                  </button>
                </div>
                <button
                  type="button"
                  className="primary-button"
                  disabled={!inStockOrMadeToOrder}
                  onClick={handleAdd}
                >
                  {inStockOrMadeToOrder
                    ? `${shop.t('Add to bag', 'Shyira mu gikapu')} · ${money(product.price * quantity)}`
                    : shop.t('Sold out', 'Zashize')}
                  <Plus size={18} />
                </button>
              </div>

              <div className="product-added" aria-live="polite">
                {justAdded && (
                  <>
                    <Check size={15} />
                    <span>{shop.notice || shop.t('Added to your bag', 'Byashyizwe mu gikapu')}</span>
                    <button type="button" onClick={() => shop.setCartOpen(true)}>
                      {shop.t('Open bag', 'Reba igikapu')}
                    </button>
                    <Link href="/checkout" style={{ fontWeight: 500, textDecoration: 'underline' }}>
                      {shop.t('Checkout', 'Kwishyura')} →
                    </Link>
                  </>
                )}
              </div>

              <div className="product-reassurance">
                <span><Truck size={14} /> {shop.t('Scheduled Kigali delivery', 'Kugezwa i Kigali ku gihe')}</span>
                <span><Leaf size={14} /> {shop.t('Conditioned fresh stems', 'Indabo nshya zibungabunzwe')}</span>
                <span><Box size={14} /> {shop.t('Complimentary gift card', 'Ikarita y’ubutumwa irimo')}</span>
              </div>
              <p className="product-smallprint">
                {shop.t('Delivery charges are calculated by zone at checkout.', 'Amafaranga yo kugeza indabo abarwa ukurikije aho ziherereye.')}{' '}
                <Link href="/delivery" style={{ textDecoration: 'underline' }}>
                  {shop.t('View delivery zones', 'Reba aho tugeza indabo')}
                </Link>
              </p>
            </>
          )}
        </div>
      </div>

      <section className="product-care" aria-label={shop.t('Bouquet care guide', 'Uko bafata indabo')}>
        <div>
          <span className="eyebrow">{shop.t('BOUQUET CARE', 'UBURYO BWO KUZIFATA')}</span>
          <h2>{shop.t('Caring for your stems.', 'Uko indabo zimara igihe.')}</h2>
        </div>
        <div>
          <h3>{shop.t('Fresh water & trim', 'Amazi meza no gukata')}</h3>
          <p>
            {shop.t(
              'Trim 2 cm off each stem at an angle and place in clean, cool water. Refresh the water every two days.',
              'Kata santimetero 2 ku mpera z’uruti uzishyire mu mazi meza akonje. Hindura amazi buri minsi ibiri.'
            )}
          </p>
        </div>
        <div>
          <h3>{shop.t('Cool shade', 'Ahantu hafutse')}</h3>
          <p>
            {shop.t(
              'Keep your arrangement away from direct midday sun, warm appliances, and ripening fruit.',
              'Zishyire ahantu hatagerwa n’izuba ryinshi cyangwa ubushyuhe bukabije kugira ngo zimare igihe.'
            )}
          </p>
        </div>
      </section>

      {related.length > 0 && (
        <section className="related-section" aria-label={shop.t('Related arrangements', 'Izindi ndabo zijyanye')}>
          <span className="eyebrow">{shop.t('COMPLEMENTARY ARRANGEMENTS', 'IZINDI NDABO NZIZA')}</span>
          <h2>{shop.t('You may also love.', 'Izindi wakunda.')}</h2>
          <div className="related-grid">
            {related.map(rel => {
              const relName = shop.language === 'rw' && rel.nameRw ? rel.nameRw : rel.name;
              return (
                <article key={rel.id}>
                  <Link className="related-photo" href={`/flowers/${rel.slug}`}>
                    <img src={rel.image} alt={relName} width={450} height={450} loading="lazy" />
                    <span aria-hidden="true"><ArrowUpRight size={16} /></span>
                  </Link>
                  <div className="related-card-meta">
                    <Link href={`/flowers/${rel.slug}`}>{relName}</Link>
                    <span>{rel.preview ? shop.t('Enquire', 'Twandikire') : money(rel.price)}</span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
