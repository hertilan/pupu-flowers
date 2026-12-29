'use client';
import { localLabel } from '@/lib/flowers/locale';
import Link from 'next/link';
import { useCallback, useRef, useState, useEffect, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Calendar, CheckCircle2, Clock, Flower2, Headphones, Loader2, Lock, MapPin, Search, Sparkles, Star, Tag, Truck, X } from 'lucide-react';
import { shopRequest, useShop } from './shop-context';
import { money } from '@/lib/flowers/types';
import { kigaliDate, validFutureDate } from '@/lib/flowers/validation';
import { getSectorsForDistrict } from '@/lib/rwanda-locations';

const KIGALI_PLACES = Array.from(new Set([
  'Kimironko Market',
  'Kimihurura',
  'Kacyiru',
  'Remera',
  'Nyarutarama',
  'Kisimenti',
  'Kigali Heights',
  'Gishushu',
  'Gisozi',
  'Kanombe',
  'Kicukiro Centre',
  'Nyamirambo',
  'Muhima',
  'Nyarugenge',
  'Kagugu',
  'Gacuriro',
  'Niboye',
  'Sonatubes',
  'Kabuga',
  'Masaka',
  'Rebero',
  'Rwandex',
  'Kiyovu',
  ...getSectorsForDistrict('Gasabo'),
  ...getSectorsForDistrict('Kicukiro'),
  ...getSectorsForDistrict('Nyarugenge'),
]));

type Order = {
  id: string;
  guestToken?: string | null;
  status: string;
  paymentStatus: string;
  total: number;
  subtotal?: number;
  deliveryCharge?: number;
  discountAmount?: number;
  promoCode?: string;
  deliveryDate: string;
  zoneName: string;
  recipientName?: string;
  address?: string;
  gift?: string;
  items: { id: string; name: string; quantity: number; price: number }[];
  updates: { id: string; status: string; message: string; createdAt: string }[];
};

type FieldErrors = Partial<Record<'buyerName' | 'email' | 'phone' | 'recipientName' | 'recipientPhone' | 'address' | 'zoneId' | 'deliveryDate' | 'paymentPhone' | 'cardFields' | 'terms', string>>;

const TIME_SLOTS = [
  { id: 'Morning (09:00–12:00)', labelEn: 'Morning', labelRw: 'Mu gitondo', hours: '09:00 – 12:00' },
  { id: 'Afternoon (12:00–16:00)', labelEn: 'Afternoon', labelRw: 'Nyuma ya saa sita', hours: '12:00 – 16:00' },
  { id: 'Evening (16:00–19:00)', labelEn: 'Evening', labelRw: 'Nimugoroba', hours: '16:00 – 19:00' },
] as const;

export function Checkout() {
  const shop = useShop();
  const [buyerName, setBuyerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [placeSuggestionsOpen, setPlaceSuggestionsOpen] = useState(false);
  const [remotePlaces, setRemotePlaces] = useState<string[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [zoneId, setZoneId] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryTime, setDeliveryTime] = useState<string>(TIME_SLOTS[0].id);
  const [hasSpecialWords, setHasSpecialWords] = useState(false);
  const [gift, setGift] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountAmount: number } | null>(null);
  const [promoError, setPromoError] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'MANUAL' | 'MOMO' | 'AIRTEL' | 'CARD'>('MANUAL');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [paymentInfo, setPaymentInfo] = useState<{ status: string; instructions?: string; redirectUrl?: string } | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const draftLoaded = useRef(false);
  const lastSavedDraft = useRef('');

  const requestKey = useRef('');
  const locked = useRef(false);

  useEffect(() => {
    if (!shop.user) return;
    if (!buyerName && shop.user.name) setBuyerName(shop.user.name);
    if (!email && shop.user.email) setEmail(shop.user.email);
    if (!phone && shop.user.phone) setPhone(shop.user.phone);
  }, [shop.user, buyerName, email, phone]);

  useEffect(() => {
    if (!shop.hydrated || draftLoaded.current || !shop.draft) return;
    draftLoaded.current = true;
    const d = shop.draft;
    if (d.buyerName) setBuyerName(d.buyerName);
    if (d.email) setEmail(d.email);
    if (d.phone) setPhone(d.phone);
    if (d.address) setAddress(d.address);
    if (d.zoneId) setZoneId(d.zoneId);
    if (d.deliveryDate) setDeliveryDate(d.deliveryDate);
    if (d.deliveryTime) setDeliveryTime(d.deliveryTime);
    if (d.promoCode) setPromoInput(d.promoCode);
    if (d.gift) {
      setGift(d.gift);
      setHasSpecialWords(true);
    }
    lastSavedDraft.current = JSON.stringify({
      buyerName: d.buyerName || '',
      email: d.email || '',
      phone: d.phone || '',
      address: d.address || '',
      zoneId: d.zoneId || '',
      deliveryDate: d.deliveryDate || '',
      deliveryTime: d.deliveryTime || TIME_SLOTS[0].id,
      promoCode: d.promoCode || '',
      gift: d.gift || '',
    });
  }, [shop.hydrated, shop.draft]);

  const { saveDraft } = shop;

  useEffect(() => {
    if (!shop.hydrated || order) return;
    const payload = {
      buyerName,
      email,
      phone,
      address,
      zoneId,
      deliveryDate,
      deliveryTime,
      promoCode: appliedPromo?.code || promoInput,
      gift: hasSpecialWords ? gift : '',
    };
    const serialized = JSON.stringify(payload);
    if (serialized === lastSavedDraft.current) return;
    const timer = setTimeout(() => {
      if (!buyerName && !email && !phone && !address && !gift && !zoneId && !deliveryDate) return;
      lastSavedDraft.current = serialized;
      saveDraft(payload);
    }, 800);
    return () => clearTimeout(timer);
  }, [shop.hydrated, order, buyerName, email, phone, address, zoneId, deliveryDate, deliveryTime, appliedPromo, promoInput, hasSpecialWords, gift, saveDraft]);

  const minDate = kigaliDate(new Date(Date.now() + 86400000));
  const maxDate = kigaliDate(new Date(Date.now() + 365 * 86400000));
  const fee = shop.zones.find(z => z.id === zoneId)?.charge || 0;
  const discount = appliedPromo?.discountAmount || 0;
  const localMatches = KIGALI_PLACES.filter(p => !address.trim() || p.toLowerCase().includes(address.trim().toLowerCase())).slice(0, 6);
  const matchingPlaces = address.trim().length >= 3 && remotePlaces.length ? remotePlaces : localMatches;

  useEffect(() => {
    const q = address.trim();
    if (!placeSuggestionsOpen || q.length < 3) {
      setRemotePlaces([]);
      setPlacesLoading(false);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      setPlacesLoading(true);
      shopRequest<{ places: string[] }>(`places?q=${encodeURIComponent(q)}`)
        .then(res => {
          if (active && Array.isArray(res.places)) setRemotePlaces(res.places);
        })
        .catch(() => undefined)
        .finally(() => { if (active) setPlacesLoading(false); });
    }, 280);
    return () => { active = false; clearTimeout(timer); };
  }, [address, placeSuggestionsOpen]);
  const unavailable = shop.lines.some(l => {
    const p = shop.products.find(p => p.id === l.productId && !p.preview);
    return !p || (!p.madeToOrder && p.stock < l.quantity);
  });

  async function applyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoBusy(true);
    setPromoError('');
    try {
      const res = await shopRequest<{ valid: boolean; code: string; discountAmount: number }>('promo', {
        code,
        subtotal: shop.total,
      });
      setAppliedPromo({ code: res.code, discountAmount: res.discountAmount });
      setPromoInput(res.code);
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(err instanceof Error ? err.message : shop.t('Invalid promo code.', 'Kode ntiyemewe.'));
    } finally {
      setPromoBusy(false);
    }
  }

  const effectiveRecipientName = buyerName;
  const effectiveRecipientPhone = phone;

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    const phonePattern = /^\+?[0-9 ()-]{7,25}$/;
    if (buyerName.trim().length < 2) next.buyerName = shop.t('Enter your full name (at least 2 characters).', 'Andika amazina yawe yuzuye.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = shop.t('Enter a valid email address.', 'Andika imeyili ikwiye.');
    if (!phonePattern.test(phone.trim())) next.phone = shop.t('Enter a valid phone number (e.g. +250 78...).', 'Andika nimero ya telefoni ikwiye.');
    if (address.trim().length < 5) next.address = shop.t('Search or type your delivery place in Kigali.', 'Andika cyangwa uhitemo aho indabo zigezwa.');
    if (!zoneId) next.zoneId = shop.t('Select a Kigali delivery zone.', 'Hitamo agace ko kugezamo indabo.');
    if (!deliveryDate) {
      next.deliveryDate = shop.t('Choose a preferred delivery date.', 'Hitamo itariki yo kugeza indabo.');
    } else if (!validFutureDate(deliveryDate)) {
      next.deliveryDate = shop.t(
        'This date is unavailable. Choose tomorrow or a date within the next year.',
        'Iyi tariki ntishoboka. Hitamo ejo cyangwa indi tariki iri imbere.'
      );
    }
    if ((paymentMethod === 'MOMO' || paymentMethod === 'AIRTEL') && !phonePattern.test((paymentPhone || phone).trim())) {
      next.paymentPhone = shop.t('Enter a valid Mobile Money phone number.', 'Andika nimero ya Mobile Money ikwiye.');
    }
    if (paymentMethod === 'CARD') {
      const digits = cardNumber.replace(/\s+/g, '');
      if (cardHolder.trim().length < 2 || digits.length < 12 || !/^\d{2}\/\d{2}$/.test(cardExpiry.trim()) || cardCvc.trim().length < 3) {
        next.cardFields = shop.t('Enter valid cardholder name, card number, MM/YY expiry, and CVC.', 'Uzuza amakuru y’ikarita ya banki neza.');
      }
    }
    if (!termsAccepted) next.terms = shop.t('Please confirm you have read the terms and privacy information.', 'Emeza ko wasomye amabwiriza.');
    return next;
  };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (locked.current) return;
    setError('');
    const nextErrors = validate();
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setError(shop.t('Please check the highlighted fields before continuing.', 'Kosora ibibazo bigaragara mbere yo gukomeza.'));
      return;
    }

    locked.current = true;
    setBusy(true);
    if (!requestKey.current) requestKey.current = crypto.randomUUID();

    const customizationNotes = shop.lines
      .map(l => {
        const p = shop.products.find(prod => prod.id === l.productId);
        const parts = [
          l.presentation === 'gift-boxed' ? 'Gift-boxed' : l.presentation === 'signature' ? 'Signature tie' : '',
          l.wrap ? `${l.wrap} wrap` : '',
        ].filter(Boolean);
        return parts.length && p ? `${p.name}: ${parts.join(', ')}` : '';
      })
      .filter(Boolean)
      .join('; ');

    const combinedAddress = [
      address.trim(),
      `Window: ${deliveryTime}`,
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 300);

    const combinedGift = [
      hasSpecialWords ? gift.trim() : '',
      customizationNotes ? `[${customizationNotes}]` : '',
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 300);

    try {
      const created = await shopRequest<Order>('orders', {
        requestKey: requestKey.current,
        items: shop.lines.map(({ productId, quantity }) => ({ productId, quantity })),
        buyerName: buyerName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        recipientName: effectiveRecipientName.trim(),
        recipientPhone: effectiveRecipientPhone.trim(),
        address: combinedAddress,
        zoneId,
        deliveryDate,
        gift: combinedGift,
        ...(appliedPromo?.code ? { promoCode: appliedPromo.code } : {}),
        paymentMethod,
      });

      if (paymentMethod === 'MANUAL' || !shop.onlinePayments) {
        setOrder(created);
        shop.clear();
      } else {
        const payRes = await shopRequest<{ paymentId: string; status: string; redirectUrl?: string; instructions?: string }>('payments', {
          orderId: created.id,
          method: paymentMethod,
          idempotencyKey: crypto.randomUUID(),
          phone: (paymentPhone || phone).trim(),
        });
        setPaymentInfo({
          status: payRes.status,
          instructions: payRes.instructions,
          redirectUrl: payRes.redirectUrl,
        });
        setOrder(created);
        if (payRes.status === 'PAID') {
          shop.clear();
        } else if (payRes.redirectUrl) {
          window.location.assign(payRes.redirectUrl);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : shop.t('Unable to submit your order.', 'Ntibishoboye kohereza ubusabe.'));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  const resetRequestKey = () => {
    if (!busy) requestKey.current = '';
  };

  if (order) {
    return (
      <main className="shop-page checkout-confirmation">
        <div className="confirmation-intro">
          <CheckCircle2 size={44} style={{ margin: '0 auto', color: 'var(--flower-primary)' }} />
          <span className="eyebrow">{shop.t('ORDER REQUEST RECEIVED', 'UBUSABE BWAKIRIWE')}</span>
          <h1>{shop.t('Your request is with us.', 'Ubusabe bwawe bwakiriwe.')}</h1>
          <p>
            {paymentInfo?.status === 'PENDING'
              ? shop.t(
                  'Your order is awaiting payment confirmation. Do not refresh away from your payment prompt; once confirmed, your bag will clear automatically.',
                  'Ubusabe bwawe butegereje kwemezwa kw’ishyura.'
                )
              : shop.t(
                  'No payment has been taken yet. Our Kigali studio will confirm stem availability, payment arrangements, and your delivery window.',
                  'Nta mafaranga yishyuwe. Ikipe yacu i Kigali izakwemeza indabo zihari, uburyo bwo kwishyura n’igihe zizakugeraho.'
                )}
          </p>
          {paymentInfo?.instructions && (
            <p style={{ fontWeight: 500, color: 'var(--flower-primary)' }}>{paymentInfo.instructions}</p>
          )}
          <div className="delivery-scene" aria-hidden="true">
            <span className="delivery-flower flower-one">✳</span>
            <span className="delivery-flower flower-two">✳</span>
            <div className="delivery-van">
              <span>pupu</span>
              <small>FLOWERS</small>
              <span className="wheel wheel-one" />
              <span className="wheel wheel-two" />
            </div>
            <div className="delivery-road" />
          </div>
          <div className="confirmation-ref">
            <span>{shop.t('Reference', 'Nimero y’ubusabe')}:</span>
            <strong>{order.id}</strong>
          </div>
        </div>

        <div className="confirmation-details">
          <div>
            <h2>{shop.t('Selected flowers', 'Indabo wahisemo')}</h2>
            {order.items.map(item => (
              <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--flower-border)', fontSize: 13 }}>
                <span>{item.name} × {item.quantity}</span>
                <strong>{money(item.price * item.quantity)}</strong>
              </div>
            ))}
            {order.discountAmount ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', fontSize: 13, color: 'var(--flower-primary)' }}>
                <span>{shop.t('Promo discount', 'Igabanyirizwa')} ({order.promoCode})</span>
                <strong>−{money(order.discountAmount)}</strong>
              </div>
            ) : null}
            <div className="summary-total" style={{ marginTop: 18 }}>
              <span>{shop.t('Total', 'Igiteranyo')}</span>
              <strong>{money(order.total)}</strong>
            </div>
            <p>
              {shop.t('Status', 'Imiterere')}: <strong>{localLabel(order.status, shop.language)}</strong> ·{' '}
              {localLabel(order.paymentStatus, shop.language)}
            </p>
          </div>

          <div>
            <h2>{shop.t('Delivery summary', 'Amakuru yo kugeza indabo')}</h2>
            <p>
              <strong>{shop.t('Date', 'Itariki')}:</strong> {order.deliveryDate}
            </p>
            <p>
              <strong>{shop.t('Zone', 'Agace')}:</strong> {order.zoneName}
            </p>
            {order.recipientName && (
              <p>
                <strong>{shop.t('Recipient', 'Uwo zigenewe')}:</strong> {order.recipientName}
              </p>
            )}
            {order.address && (
              <p>
                <strong>{shop.t('Address & window', 'Aderesi n’isaha')}:</strong> {order.address}
              </p>
            )}
            {order.gift && (
              <blockquote>“{order.gift}”</blockquote>
            )}
          </div>
        </div>

        <div className="confirmation-actions">
          <Link
            className="primary-button"
            href={`/tracking/${order.id}${order.guestToken ? `?token=${encodeURIComponent(order.guestToken)}` : ''}`}
          >
            {shop.t('Track your order', 'Kurikirana ubusabe')}
          </Link>
          <Link className="flower-chip" href="/shop">
            {shop.t('Continue browsing', 'Komeza kureba indabo')}
          </Link>
        </div>
      </main>
    );
  }

  if (!shop.count) {
    return (
      <main className="shop-page empty-checkout">
        <Flower2 size={56} />
        <span className="eyebrow">{shop.t('YOUR FLOWER BAG', 'IGIKAPU CY’INDABO')}</span>
        <h1>{shop.t('Your bag is empty.', 'Igikapu kirimo ubusa.')}</h1>
        <p>
          {shop.t(
            'Explore our Kigali arrangements and add a bouquet to begin your delivery request.',
            'Reba indabo zacu zitegurwa i Kigali uhitemo izo wifuza.'
          )}
        </p>
        <Link className="primary-button" href="/shop">
          {shop.t('Find your flowers', 'Hitamo indabo')}
        </Link>
      </main>
    );
  }

  return (
    <main className="shop-page checkout-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">{shop.t('Home', 'Ahabanza')}</Link>
        <span aria-hidden="true">/</span>
        <Link href="/shop">{shop.t('The collection', 'Indabo zacu')}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{shop.t('Checkout', 'Kwishyura')}</span>
      </nav>

      <div className="checkout-title">
        <span className="eyebrow">{shop.t('A LITTLE LOVE, READY TO GO', 'INDABO ZITEGUYE')}</span>
        <h1>{shop.t('A thoughtful delivery.', 'Indabo zikugezeho.')}</h1>
        <p>
          {shop.t(
            'Share who the flowers are for, where they are going in Kigali, and when they should arrive.',
            'Tubwire uwo indabo zigenewe, aho zigezwa i Kigali n’igihe zikwiye kuhagerera.'
          )}
        </p>

        {shop.user ? (
          <p style={{ marginTop: 10, fontSize: 14, color: 'var(--flower-primary)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={16} />
            {shop.t('Signed in as', 'Winjiye nka')} {shop.user.name || shop.user.email}
          </p>
        ) : !shop.userLoading ? (
          <p style={{ marginTop: 10, fontSize: 14, color: 'var(--flower-ink-soft)' }}>
            {shop.t('Checking out as guest ·', 'Uragura utarinjiye ·')}{' '}
            <Link href="/login?next=/checkout" style={{ textDecoration: 'underline', fontWeight: 500 }}>
              {shop.t('Have an account? Sign in', 'Ufite konti? Injira')}
            </Link>
          </p>
        ) : null}
      </div>

      <div className="checkout-grid">
        <form
          className="checkout-form"
          noValidate
          onSubmit={submit}
          onChange={resetRequestKey}
        >
          <fieldset className="checkout-step" disabled={busy}>
            <legend>
              <span className="step-number">1</span>
              {shop.t('Your contact details', 'Amakuru yawe')}
            </legend>
            <p>
              {shop.t(
                'We will use these details to confirm your arrangement and coordinate payment.',
                'Tuzakoresha aya makuru mu kwemeza indabo zawe no gutunganya uburyo bwo kwishyura.'
              )}
            </p>
            <div className="field-grid">
              <label className="checkout-field field-wide">
                <span>{shop.t('Your full name', 'Amazina yawe yuzuye')}</span>
                <input
                  name="buyerName"
                  type="text"
                  autoComplete="name"
                  value={buyerName}
                  onChange={e => { setBuyerName(e.target.value); setFieldErrors(prev => ({ ...prev, buyerName: undefined })); }}
                  aria-invalid={Boolean(fieldErrors.buyerName)}
                  required
                />
                {fieldErrors.buyerName && <small className="field-error" role="alert">{fieldErrors.buyerName}</small>}
              </label>
              <label className="checkout-field">
                <span>{shop.t('Email address', 'Imeyili')}</span>
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setFieldErrors(prev => ({ ...prev, email: undefined })); }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  required
                />
                {fieldErrors.email && <small className="field-error" role="alert">{fieldErrors.email}</small>}
              </label>
              <label className="checkout-field">
                <span>{shop.t('Phone number', 'Nimero ya telefoni')}</span>
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+250 78..."
                  value={phone}
                  onChange={e => { setPhone(e.target.value); setFieldErrors(prev => ({ ...prev, phone: undefined })); }}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  required
                />
                {fieldErrors.phone && <small className="field-error" role="alert">{fieldErrors.phone}</small>}
              </label>
            </div>
          </fieldset>

          <fieldset className="checkout-step" disabled={busy}>
            <legend>
              <span className="step-number">2</span>
              {shop.t('Delivery & special words', 'Aho zigezwa n’ubutumwa')}
            </legend>
            <p>
              {shop.t(
                'Search a Kigali area or type any local landmark where we should deliver.',
                'Shaka cyangwa wandike aho indabo zigezwa i Kigali.'
              )}
            </p>

            <div className="field-grid">
              <label className="checkout-field field-wide" style={{ position: 'relative' }}>
                <span>{shop.t('Delivery place / address in Kigali', 'Aho indabo zigezwa i Kigali')}</span>
                <div style={{ position: 'relative' }}>
                  <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--flower-ink-soft)', pointerEvents: 'none' }} />
                  <input
                    name="address"
                    type="text"
                    maxLength={200}
                    autoComplete="off"
                    placeholder={shop.t('Search e.g. Kimironko Market, or type e.g. Kimihurura ku Kazu k’Amazi', 'Urugero: Kimironko Market cyangwa Kimihurura ku Kazu k’Amazi')}
                    value={address}
                    style={{ paddingLeft: 36 }}
                    onFocus={() => setPlaceSuggestionsOpen(true)}
                    onBlur={() => setTimeout(() => setPlaceSuggestionsOpen(false), 150)}
                    onChange={e => {
                      setAddress(e.target.value);
                      setPlaceSuggestionsOpen(true);
                      setFieldErrors(prev => ({ ...prev, address: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrors.address)}
                    required
                  />
                </div>
                {placeSuggestionsOpen && (matchingPlaces.length > 0 || placesLoading) && (
                  <div
                    role="listbox"
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      zIndex: 25,
                      background: 'var(--flower-background)',
                      border: '1px solid var(--flower-border)',
                      borderRadius: 6,
                      boxShadow: '0 10px 24px rgba(0,0,0,0.08)',
                      marginTop: 4,
                      maxHeight: 220,
                      overflowY: 'auto',
                    }}
                  >
                    {placesLoading && !matchingPlaces.length && (
                      <div style={{ padding: '10px 12px', fontSize: 13, color: 'var(--flower-ink-soft)' }}>
                        {shop.t('Searching Rwanda places…', 'Turimo gushaka aho hantu mu Rwanda…')}
                      </div>
                    )}
                    {matchingPlaces.map(place => (
                      <button
                        key={place}
                        type="button"
                        onMouseDown={e => {
                          e.preventDefault();
                          setAddress(place);
                          setPlaceSuggestionsOpen(false);
                          setFieldErrors(prev => ({ ...prev, address: undefined }));
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '9px 12px',
                          border: 0,
                          borderBottom: '1px solid var(--flower-border)',
                          background: 'transparent',
                          cursor: 'pointer',
                          fontSize: 13.5,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <MapPin size={13} style={{ flexShrink: 0, color: 'var(--flower-primary)' }} />
                        <span>{place}</span>
                      </button>
                    ))}
                  </div>
                )}
                {fieldErrors.address && <small className="field-error" role="alert">{fieldErrors.address}</small>}
              </label>

              <label className="checkout-field">
                <span>{shop.t('Delivery zone', 'Agace ko kugezamo')}</span>
                <select
                  name="zoneId"
                  value={zoneId}
                  onChange={e => { setZoneId(e.target.value); setFieldErrors(prev => ({ ...prev, zoneId: undefined })); }}
                  aria-invalid={Boolean(fieldErrors.zoneId)}
                  required
                >
                  <option value="">{shop.t('Choose your zone', 'Hitamo aho uri')}</option>
                  {shop.zones.map(z => (
                    <option key={z.id} value={z.id}>
                      {z.name} · {money(z.charge)}
                    </option>
                  ))}
                </select>
                {fieldErrors.zoneId && <small className="field-error" role="alert">{fieldErrors.zoneId}</small>}
              </label>

              <label className="checkout-field">
                <span>{shop.t('Preferred delivery date', 'Itariki wifuza')}</span>
                <input
                  name="deliveryDate"
                  type="date"
                  min={minDate}
                  max={maxDate}
                  value={deliveryDate}
                  onChange={e => {
                    const val = e.target.value;
                    setDeliveryDate(val);
                    if (val && !validFutureDate(val)) {
                      setFieldErrors(prev => ({
                        ...prev,
                        deliveryDate: shop.t(
                          'Same-day and past dates are unavailable online. Choose tomorrow or later.',
                          'Iyi tariki ntishoboka. Hitamo ejo cyangwa indi tariki iri imbere.'
                        ),
                      }));
                    } else {
                      setFieldErrors(prev => ({ ...prev, deliveryDate: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.deliveryDate)}
                  required
                />
                {fieldErrors.deliveryDate && <small className="field-error" role="alert">{fieldErrors.deliveryDate}</small>}
              </label>
            </div>

            <div className="checkout-field" style={{ marginTop: 18 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Clock size={13} /> {shop.t('Preferred delivery window', 'Igihe wifuza ko zigeraho')}
              </span>
              <div className="time-slots" role="group" aria-label={shop.t('Preferred delivery window', 'Igihe wifuza ko zigeraho')}>
                {TIME_SLOTS.map(slot => (
                  <button
                    key={slot.id}
                    type="button"
                    className={`time-slot ${deliveryTime === slot.id ? 'selected' : ''}`}
                    aria-pressed={deliveryTime === slot.id}
                    onClick={() => setDeliveryTime(slot.id)}
                  >
                    <strong>{shop.t(slot.labelEn, slot.labelRw)}</strong>
                    <span>{slot.hours}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="checkout-field" style={{ marginTop: 18 }}>
              <span>{shop.t('Do you have special words you want on the flowers?', 'Hari amagambo yihariye wifuza ko twandika ku ndabo?')}</span>
              <div className="recipient-toggle" role="group" aria-label={shop.t('Special words on flowers', 'Amagambo ku ndabo')} style={{ marginBottom: hasSpecialWords ? 10 : 0 }}>
                <button
                  type="button"
                  className={!hasSpecialWords ? 'selected' : ''}
                  aria-pressed={!hasSpecialWords}
                  onClick={() => setHasSpecialWords(false)}
                >
                  {shop.t('No', 'Oya')}
                </button>
                <button
                  type="button"
                  className={hasSpecialWords ? 'selected' : ''}
                  aria-pressed={hasSpecialWords}
                  onClick={() => setHasSpecialWords(true)}
                >
                  {shop.t('Yes, add words', 'Yego, andikaho')}
                </button>
              </div>
              {hasSpecialWords && (
                <textarea
                  name="gift"
                  maxLength={200}
                  placeholder={shop.t('Write the message you want on your flowers…', 'Andika ubutumwa bwihariye bushobora gushyirwa ku ndabo…')}
                  value={gift}
                  onChange={e => setGift(e.target.value)}
                />
              )}
            </div>

            <div className="delivery-note">
              <Calendar size={14} />
              <span>
                {shop.t(
                  'Need urgent same-day delivery? Reach out on WhatsApp and our studio will confirm driver availability.',
                  'Ukeneye ko zihita zikugeraho uyu munsi? Twandikire kuri WhatsApp.'
                )}
              </span>
            </div>
          </fieldset>

          <fieldset className="checkout-step" disabled={busy}>
            <legend>
              <span className="step-number">3</span>
              {shop.t('Payment method', 'Uburyo bwo kwishyura')}
            </legend>
            <p>
              {shop.t(
                'Online mobile money and card checkout are being prepared. Submit your request now and our team will confirm payment with you.',
                'Kwishyura kuri interineti biri gutegurwa. Ohereza ubusabe bwawe tubanze tubyemeze mbere yo kwishyura.'
              )}
            </p>
            <div className="payment-options">
              <label className={`payment-option ${paymentMethod === 'MANUAL' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="paymentMethod"
                  value="MANUAL"
                  checked={paymentMethod === 'MANUAL'}
                  onChange={() => setPaymentMethod('MANUAL')}
                />
                <span>
                  {shop.t('Order Now, Pay Later', 'Fata indabo ubu, wishyure nyuma')}
                  <small>{shop.t('Reserve your bouquet and pay after', 'Fata indabo ubu, wishyure nyuma')}</small>
                </span>
              </label>

              {(['MOMO', 'AIRTEL', 'CARD'] as const).map(method => {
                const enabled = shop.onlinePayments || shop.manualOrdering;
                const badge =
                  method === 'MOMO' ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '2px 8px', borderRadius: 4, background: '#ffcc00', color: '#1b1917', fontWeight: 800, fontSize: 11, letterSpacing: '0.03em' }}>MTN MoMo</span>
                  ) : method === 'AIRTEL' ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '2px 8px', borderRadius: 4, background: '#e40000', color: '#ffffff', fontWeight: 800, fontSize: 11, letterSpacing: '0.03em' }}>airtel money</span>
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '2px 8px', borderRadius: 4, background: '#1e293b', color: '#ffffff', fontWeight: 700, fontSize: 11, letterSpacing: '0.03em' }}>VISA / MC</span>
                  );
                const label =
                  method === 'MOMO'
                    ? 'MTN Mobile Money'
                    : method === 'AIRTEL'
                      ? 'Airtel Money'
                      : shop.t('Bank Card', 'Ikarita ya banki');
                return (
                  <label
                    key={method}
                    className={`payment-option ${paymentMethod === method ? 'selected' : ''}`}
                    style={!enabled ? { opacity: 0.65, cursor: 'not-allowed' } : undefined}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method}
                      disabled={!enabled}
                      checked={paymentMethod === method}
                      onChange={() => setPaymentMethod(method)}
                    />
                    <span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {badge}
                        <span>{label}</span>
                      </span>
                      <small>
                        {shop.onlinePayments
                          ? shop.t('Instant verified payment', 'Kwishyura ako kanya')
                          : shop.t('Available · Confirmed with our studio', 'Birakora · Byemezwa n’ikipe yacu')}
                      </small>
                    </span>
                  </label>
                );
              })}
            </div>

            {(paymentMethod === 'MOMO' || paymentMethod === 'AIRTEL') && (
              <div style={{ marginTop: 16, padding: '16px 18px', borderRadius: 6, border: '1px solid var(--flower-border)', background: 'var(--flower-muted)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  <strong style={{ fontSize: 14 }}>
                    {paymentMethod === 'MOMO' ? 'MTN Mobile Money' : 'Airtel Money'}
                  </strong>
                  <span style={{ padding: '2px 8px', borderRadius: 4, background: paymentMethod === 'MOMO' ? '#ffcc00' : '#e40000', color: paymentMethod === 'MOMO' ? '#1b1917' : '#ffffff', fontWeight: 800, fontSize: 11 }}>
                    {paymentMethod === 'MOMO' ? 'MTN MoMo' : 'airtel money'}
                  </span>
                </div>
                <label className="checkout-field" style={{ marginBottom: 6 }}>
                  <span>{shop.t('Mobile Money Phone Number', 'Nimero ya Mobile Money')}</span>
                  <input
                    type="tel"
                    placeholder="+250 78X XXX XXX"
                    value={paymentPhone}
                    onChange={e => { setPaymentPhone(e.target.value); setFieldErrors(prev => ({ ...prev, paymentPhone: undefined })); }}
                    aria-invalid={Boolean(fieldErrors.paymentPhone)}
                  />
                  {fieldErrors.paymentPhone && <small className="field-error" role="alert">{fieldErrors.paymentPhone}</small>}
                </label>
                <small style={{ color: 'var(--flower-ink-soft)', display: 'block', fontSize: 12.5 }}>
                  {shop.onlinePayments
                    ? shop.t('You will receive a payment prompt on this number.', 'Uzahabwa ubutumwa bwo kwishyura kuri iyi nimero.')
                    : shop.t('Your order will be placed with this Mobile Money number for confirmation.', 'Iri tumiza rirakomeza rikoreshe iyi nimero ya Mobile Money.')}
                </small>
              </div>
            )}

            {paymentMethod === 'CARD' && (
              <div style={{ marginTop: 16, padding: '16px 18px', borderRadius: 6, border: '1px solid var(--flower-border)', background: 'var(--flower-muted)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  <strong style={{ fontSize: 14 }}>{shop.t('Bank Card Details', 'Amakuru y’ikarita ya banki')}</strong>
                  <span style={{ padding: '2px 8px', borderRadius: 4, background: '#1e293b', color: '#ffffff', fontWeight: 700, fontSize: 11 }}>VISA / MASTERCARD</span>
                </div>
                <div className="field-grid">
                  <label className="checkout-field field-wide">
                    <span>{shop.t('Cardholder Name', 'Izina riri ku ikarita')}</span>
                    <input type="text" placeholder="Jane Doe" value={cardHolder} onChange={e => { setCardHolder(e.target.value); setFieldErrors(prev => ({ ...prev, cardFields: undefined })); }} />
                  </label>
                  <label className="checkout-field field-wide">
                    <span>{shop.t('Card Number', 'Nimero y’ikarita')}</span>
                    <input type="text" inputMode="numeric" placeholder="4532 •••• •••• ••••" maxLength={19} value={cardNumber} onChange={e => { setCardNumber(e.target.value); setFieldErrors(prev => ({ ...prev, cardFields: undefined })); }} />
                  </label>
                  <label className="checkout-field">
                    <span>{shop.t('Expiry (MM/YY)', 'Igihe izarangirira')}</span>
                    <input type="text" placeholder="08/28" maxLength={5} value={cardExpiry} onChange={e => { setCardExpiry(e.target.value); setFieldErrors(prev => ({ ...prev, cardFields: undefined })); }} />
                  </label>
                  <label className="checkout-field">
                    <span>CVC</span>
                    <input type="password" inputMode="numeric" placeholder="123" maxLength={4} value={cardCvc} onChange={e => { setCardCvc(e.target.value); setFieldErrors(prev => ({ ...prev, cardFields: undefined })); }} />
                  </label>
                </div>
                {fieldErrors.cardFields && <small className="field-error" role="alert" style={{ display: 'block', marginTop: 6 }}>{fieldErrors.cardFields}</small>}
              </div>
            )}
          </fieldset>

          {paymentMethod === 'MANUAL' && !shop.manualOrdering && (
            <p className="checkout-error" role="status">
              {shop.t('Order requests are not open yet. Please contact us directly.', 'Gutanga ubusabe ntibiratangira. Twandikire.')}
            </p>
          )}
          {unavailable && (
            <p className="checkout-error" role="alert">
              {shop.t('Some items in your bag are unavailable or exceed current stock. Please update your bag.', 'Zimwe mu ndabo ntizihari cyangwa umubare urenze izihari. Kosora igikapu.')}
            </p>
          )}
          {error && (
            <p className="checkout-error" role="alert">
              {error}
            </p>
          )}

          <label className="checkout-terms">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={e => { setTermsAccepted(e.target.checked); setFieldErrors(prev => ({ ...prev, terms: undefined })); }}
              aria-invalid={Boolean(fieldErrors.terms)}
            />
            <span>
              {shop.t('I have read and agree to the', 'Nasomye kandi nemeye')}{' '}
              <Link href="/terms" style={{ textDecoration: 'underline' }}>{shop.t('terms', 'amabwiriza')}</Link>{' '}
              {shop.t('and', 'na')}{' '}
              <Link href="/privacy" style={{ textDecoration: 'underline' }}>{shop.t('privacy information', 'amakuru y’ibanga')}</Link>.
              {fieldErrors.terms && <small className="field-error" style={{ display: 'block', marginTop: 4 }} role="alert">{fieldErrors.terms}</small>}
            </span>
          </label>

          <button
            type="submit"
            className="primary-button confirm-order"
            disabled={busy || (paymentMethod === 'MANUAL' && !shop.manualOrdering) || (paymentMethod !== 'MANUAL' && !shop.onlinePayments) || unavailable || !shop.zones.length}
          >
            {busy ? (
              <>
                <Loader2 size={18} className="loading-spinner" />
                {shop.t('Submitting your request…', 'Birimo koherezwa…')}
              </>
            ) : (
              shop.t('Send order request', 'Ohereza ubusabe')
            )}
          </button>

          <p className="demo-disclaimer" style={{ marginTop: 14, fontSize: 11, color: 'var(--flower-muted-foreground)' }}>
            <Lock size={12} />
            <span>{shop.t('Stock is reserved only when the server accepts your request.', 'Indabo zirabikwa iyo ubusabe bwawe bwakiriwe.')}</span>
          </p>
        </form>

        <aside className="checkout-summary" aria-label={shop.t('Order summary', 'Incamake y’ubusabe')}>
          <span className="eyebrow">{shop.t('ORDER SUMMARY', 'INCAMAKE')}</span>
          <h2>{shop.t('Your flowers', 'Indabo zawe')}</h2>

          {shop.lines.map(line => {
            const p = shop.products.find(prod => prod.id === line.productId && !prod.preview);
            const itemName = p ? (shop.language === 'rw' && p.nameRw ? p.nameRw : p.name) : shop.t('Unavailable item', 'Ntibiboneka');
            const customLabel = [
              line.presentation === 'gift-boxed' ? shop.t('Gift-boxed', 'Mu isanduku') : line.presentation === 'signature' ? shop.t('Signature tie', 'Isanzwe') : '',
              line.wrap ? (line.wrap === 'blush' ? shop.t('Blush wrap', 'Impapuro za roza') : shop.t('Ivory wrap', 'Impapuro zera')) : '',
            ].filter(Boolean).join(' · ');

            return (
              <div className="summary-item" key={line.productId}>
                {p ? (
                  <img src={p.image} alt={itemName} width={70} height={85} />
                ) : (
                  <div style={{ width: 70, height: 85, background: 'var(--flower-border)', borderRadius: '35px 35px 3px 3px' }} />
                )}
                <div>
                  <h3>{itemName}</h3>
                  <p>
                    {shop.t('Qty', 'Umubare')}: {line.quantity}
                    {customLabel ? ` · ${customLabel}` : ''}
                  </p>
                  <button type="button" className="text-link" style={{ fontSize: 11 }} onClick={() => shop.setCartOpen(true)}>
                    {shop.t('Edit bag', 'Hindura')}
                  </button>
                </div>
                <span>{money((p?.price || 0) * line.quantity)}</span>
              </div>
            );
          })}

          <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--flower-border)' }}>
            <label className="checkout-field" style={{ gap: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Tag size={12} /> {shop.t('Promo code', 'Kode y’igabanyirizwa')}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  placeholder="PUPU10"
                  value={promoInput}
                  onChange={e => { setPromoInput(e.target.value.toUpperCase()); setPromoError(''); }}
                  disabled={promoBusy}
                />
                {appliedPromo ? (
                  <button
                    type="button"
                    className="flower-chip"
                    onClick={() => { setAppliedPromo(null); setPromoInput(''); setPromoError(''); }}
                    aria-label={shop.t('Remove promo code', 'Kuraho kode')}
                  >
                    <X size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="flower-chip"
                    disabled={promoBusy || !promoInput.trim()}
                    onClick={applyPromo}
                  >
                    {promoBusy ? '…' : shop.t('Apply', 'Emeza')}
                  </button>
                )}
              </div>
              {promoError && <small className="field-error" role="alert">{promoError}</small>}
              {appliedPromo && (
                <small style={{ color: 'var(--flower-primary)' }}>
                  {appliedPromo.code} · −{money(appliedPromo.discountAmount)}
                </small>
              )}
            </label>
          </div>

          <div className="summary-costs">
            <div>
              <span>{shop.t('Subtotal', 'Igiciro cy’indabo')}</span>
              <span>{money(shop.total)}</span>
            </div>
            {discount > 0 && (
              <div style={{ color: 'var(--flower-primary)' }}>
                <span>{shop.t('Discount', 'Igabanyirizwa')} ({appliedPromo?.code})</span>
                <span>−{money(discount)}</span>
              </div>
            )}
            <div>
              <span>{shop.t('Delivery', 'Kugeza indabo')}</span>
              <span>{zoneId ? money(fee) : <small>{shop.t('Choose a zone', 'Hitamo aho uri')}</small>}</span>
            </div>
            <div className="summary-total">
              <strong>{shop.t('Total', 'Igiteranyo')}</strong>
              <strong>{money(Math.max(0, shop.total - discount) + fee)}</strong>
            </div>
          </div>

          <div className="summary-promise">
            <Sparkles size={20} style={{ flexShrink: 0 }} />
            <div>
              <strong>{shop.t('Hand-tied in Kigali', 'Zitegurwa i Kigali')}</strong>
              <p>
                {shop.t(
                  'Every bouquet is conditioned fresh and includes a complimentary hand-written card.',
                  'Buri ndabo zitegurwa ari nshya kandi zikazana n’ikarita y’ubutumwa.'
                )}
              </p>
            </div>
          </div>
          <div className="summary-promise" style={{ paddingTop: 10 }}>
            <Truck size={18} style={{ flexShrink: 0 }} />
            <p style={{ margin: 0 }}>
              {deliveryDate
                ? `${shop.t('Requested', 'Itariki')}: ${deliveryDate} · ${deliveryTime}`
                : shop.t('Select a date and delivery zone on the left.', 'Hitamo itariki n’agace ko kugezamo.')}
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}

type BookingSummary = {
  id: string;
  date: string;
  timeSlot?: string | null;
  occasion: string;
  status: string;
  message: string;
  createdAt?: string;
};

type OrderFilterTab = 'all' | 'pending_payment' | 'in_transit' | 'delivered' | 'cancelled' | 'bookings';

const KIKUU_STEPS = [
  { key: 'REQUESTED', en: 'Order Placed', rw: 'Ubusabe bwakiriwe', descEn: 'Request received', descRw: 'Byakiriwe' },
  { key: 'CONFIRMED', en: 'Paid & Confirmed', rw: 'Byemejwe', descEn: 'Payment & stock verified', descRw: 'Byasuzumwe' },
  { key: 'PREPARING', en: 'Preparing', rw: 'Birategurwa', descEn: 'Hand-tying stems', descRw: 'Indabo zirategurwa' },
  { key: 'DISPATCHED', en: 'In Transit', rw: 'Biri mu nzira', descEn: 'Courier on the way', descRw: 'Biri mu nzira i Kigali' },
  { key: 'DELIVERED', en: 'Delivered', rw: 'Byagezeyo', descEn: 'Arrived safely', descRw: 'Byashyikirijwe' },
] as const;

function friendlyOrderStatus(status: string, t: (en: string, rw: string) => string) {
  switch (status) {
    case 'REQUESTED': return t('Order Placed', 'Ubusabe bwakiriwe');
    case 'CONFIRMED': return t('Confirmed', 'Byemejwe');
    case 'PREPARING': return t('Preparing Bouquet', 'Birategurwa');
    case 'DISPATCHED': return t('Out for Delivery', 'Biri mu nzira');
    case 'DELIVERED': return t('Delivered', 'Byagezeyo');
    case 'CANCELLED': return t('Cancelled', 'Byahagaritswe');
    default: return status;
  }
}

function statusStepIndex(order: Order) {
  if (order.status === 'DELIVERED') return 4;
  if (order.status === 'DISPATCHED') return 3;
  if (order.status === 'PREPARING') return 2;
  if (order.status === 'CONFIRMED' || order.paymentStatus === 'PAID') return 1;
  return 0;
}

export function Tracking() {
  const shop = useShop();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [activeTab, setActiveTab] = useState<OrderFilterTab>('all');
  const [lookupId, setLookupId] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const refresh = useCallback((silent = false) => {
    if (shop.userLoading) return;
    if (!shop.user) {
      setOrders([]);
      setBookings([]);
      setLoading(false);
      setError('');
      return;
    }
    if (!silent) setLoading(true);
    setError('');
    Promise.all([
      shopRequest<Order[]>('orders'),
      shopRequest<BookingSummary[]>('engagement/bookings').catch(() => [] as BookingSummary[]),
    ])
      .then(([nextOrders, nextBookings]) => {
        setOrders(nextOrders);
        setBookings(nextBookings);
      })
      .catch(err => setError(err.message))
      .finally(() => { if (!silent) setLoading(false); });
  }, [shop.user, shop.userLoading]);
  useEffect(() => { refresh(shop.orderUpdateTick > 0); }, [refresh, shop.orderUpdateTick]);

  const counts = {
    all: orders.length,
    pending_payment: orders.filter(o => o.status !== 'CANCELLED' && o.paymentStatus !== 'PAID').length,
    in_transit: orders.filter(o => ['REQUESTED', 'CONFIRMED', 'PREPARING', 'DISPATCHED'].includes(o.status)).length,
    delivered: orders.filter(o => o.status === 'DELIVERED').length,
    cancelled: orders.filter(o => o.status === 'CANCELLED').length,
    bookings: bookings.length,
  };

  const filteredOrders = orders.filter(o => {
    if (activeTab === 'pending_payment') return o.status !== 'CANCELLED' && o.paymentStatus !== 'PAID';
    if (activeTab === 'in_transit') return ['REQUESTED', 'CONFIRMED', 'PREPARING', 'DISPATCHED'].includes(o.status);
    if (activeTab === 'delivered') return o.status === 'DELIVERED';
    if (activeTab === 'cancelled') return o.status === 'CANCELLED';
    return true;
  });

  const tabs: { id: OrderFilterTab; label: string }[] = [
    { id: 'all', label: `${shop.t('All Orders', 'Byose')} (${counts.all})` },
    { id: 'pending_payment', label: `${shop.t('Pending Payment', 'Bitegereje kwishyura')} (${counts.pending_payment})` },
    { id: 'in_transit', label: `${shop.t('In Transit', 'Biri gutegurwa / mu nzira')} (${counts.in_transit})` },
    { id: 'delivered', label: `${shop.t('Delivered', 'Byagezeyo')} (${counts.delivered})` },
    { id: 'cancelled', label: `${shop.t('Cancelled', 'Byahagaritswe')} (${counts.cancelled})` },
    { id: 'bookings', label: `${shop.t('My Bookings', 'Gahunda')} (${counts.bookings})` },
  ];

  return (
    <main className="flower-page">
      <span className="eyebrow">{shop.t('MY ACCOUNT', 'KONTI YANJYE')}</span>
      <h1>{shop.t('My Orders & Bookings', 'Ibyo natumije n’amahugurwa')}</h1>
      {shop.user ? (
        <p style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--flower-primary)', fontWeight: 500 }}>
            <CheckCircle2 size={16} />
            {shop.t('Signed in as', 'Winjiye nka')} {shop.user.name || shop.user.email}
          </span>
          <button className="text-link" disabled={loading} onClick={() => refresh(false)}>{shop.t('Refresh updates', 'Reba amakuru mashya')}</button>
        </p>
      ) : !shop.userLoading ? (
        <div className="flower-panel" style={{ marginTop: 16 }}>
          <h2 style={{ marginTop: 0 }}>{shop.t('Track an Order', 'Kurikirana itumiza')}</h2>
          <form
            className="flower-form"
            onSubmit={e => {
              e.preventDefault();
              if (!lookupId.trim() || !lookupEmail.trim()) return;
              router.push(`/tracking/${encodeURIComponent(lookupId.trim())}?email=${encodeURIComponent(lookupEmail.trim())}`);
            }}
          >
            <label>
              {shop.t('Order Number / ID', 'Nimero y’itumiza')}
              <input type="text" required value={lookupId} onChange={e => setLookupId(e.target.value)} placeholder="e.g. cmxq..." />
            </label>
            <label>
              {shop.t('Email used at checkout', 'Imeyili wakoresheje')}
              <input type="email" required value={lookupEmail} onChange={e => setLookupEmail(e.target.value)} placeholder="you@example.com" />
            </label>
            <button type="submit" className="primary-button">{shop.t('Track Order', 'Kurikirana')}</button>
          </form>
          <p style={{ marginTop: 14, fontSize: 14 }}>
            <Link href="/login?next=/tracking" style={{ textDecoration: 'underline', fontWeight: 500 }}>
              {shop.t('Sign in', 'Injira')}
            </Link>{' '}
            {shop.t('if you have an account and want to view all your orders and bookings.', 'niba ufite konti kugira ngo urebe ibyo watumije byose.')}
          </p>
        </div>
      ) : null}

      {shop.user && (
        <div className="order-tabs" role="tablist" aria-label="Filter orders">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              className="order-tab"
              aria-pressed={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {(shop.userLoading || loading) && !orders.length && <div aria-busy="true" style={{ minHeight: 40 }} />}
      <p role="alert" className="flower-error">{error}</p>

      {shop.user && !loading && activeTab !== 'bookings' && (
        <>
          {!filteredOrders.length ? (
            <div className="flower-panel">
              <p>{shop.t('No orders in this category yet.', 'Nta byo uratumiza muri iki cyiciro.')}</p>
              <Link href="/shop" className="primary-button" style={{ marginTop: 12, display: 'inline-flex' }}>
                {shop.t('Browse flowers', 'Reba indabo')}
              </Link>
            </div>
          ) : (
            <div className="order-list-grid">
              {filteredOrders.map(o => {
                const statusClass = o.status === 'DELIVERED' ? 'delivered' : o.status === 'CANCELLED' ? 'cancelled' : '';
                const payClass = o.paymentStatus === 'PAID' ? 'paid' : 'unpaid';
                return (
                  <article className="order-summary-card" key={o.id}>
                    <div className="order-summary-top">
                      <div>
                        <strong style={{ fontSize: 16 }}>{o.items.map(i => `${i.name} × ${i.quantity}`).join(', ')}</strong>
                        <div style={{ fontSize: 13, color: 'var(--flower-ink-soft)', marginTop: 2 }}>
                          #{o.id}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <span className={`status-pill ${statusClass}`}>{friendlyOrderStatus(o.status, shop.t)}</span>
                        <span className={`status-pill ${payClass}`}>{localLabel(o.paymentStatus, shop.language)}</span>
                      </div>
                    </div>

                    <div className="order-summary-meta">
                      <span><strong>{money(o.total)}</strong></span>
                      <span>{shop.t('Delivery', 'Itariki')}: {o.deliveryDate}</span>
                      <span>{o.zoneName}</span>
                    </div>

                    <div className="order-summary-actions">
                      <Link href={`/tracking/${o.id}`} className="primary-button" style={{ padding: '8px 16px', fontSize: 13 }}>
                        {shop.t('Track Order', 'Kurikirana')} →
                      </Link>
                      {o.status === 'DELIVERED' && (
                        <Link href={`/tracking/${o.id}#post-delivery`} className="text-link" style={{ fontSize: 13 }}>
                          {shop.t('Leave Feedback / Claim Refund', 'Tanga igitekerezo / Saba gusubizwa')}
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {shop.user && !loading && activeTab === 'bookings' && (
        <section aria-label={shop.t('My booking requests', 'Gahunda nasabye')}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
            <h2 style={{ margin: 0 }}>{shop.t('My booking requests', 'Gahunda nasabye')}</h2>
            <Link href="/booking" className="text-link">{shop.t('New booking request', 'Saba indi gahunda')} →</Link>
          </div>
          {!bookings.length ? (
            <p>{shop.t('You have no booking requests yet.', 'Nta gahunda urasaba.')}</p>
          ) : (
            <div className="flower-cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
              {bookings.map(b => (
                <article className="flower-panel" key={b.id}>
                  <span className="eyebrow">{b.status}</span>
                  <h3>{localLabel(b.occasion, shop.language)}</h3>
                  <p>{b.date}{b.timeSlot ? ` · ${b.timeSlot}` : ''}</p>
                  <p style={{ fontSize: 14 }}>{b.message}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}

export function OrderTrackingDetail({ orderId }: { orderId: string }) {
  const shop = useShop();
  const searchParams = useSearchParams();
  const guestToken = searchParams.get('token') || '';
  const guestEmail = searchParams.get('email') || '';
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewMsg, setReviewMsg] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const loadOrder = useCallback((silent = false) => {
    if (!guestToken && !guestEmail && shop.userLoading) return;
    if (!guestToken && !guestEmail && !shop.user) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    setError('');
    const query = new URLSearchParams({ id: orderId });
    if (guestToken) query.set('token', guestToken);
    else if (guestEmail) query.set('email', guestEmail);
    shopRequest<Order>(`orders?${query.toString()}`)
      .then(setOrder)
      .catch(err => setError(err instanceof Error ? err.message : 'Order not found.'))
      .finally(() => { if (!silent) setLoading(false); });
  }, [orderId, guestToken, guestEmail, shop.user, shop.userLoading]);

  useEffect(() => {
    loadOrder(shop.orderUpdateTick > 0);
  }, [loadOrder, shop.orderUpdateTick]);

  async function verifyOrRetry() {
    if (!order) return;
    setActionBusy(true);
    setError('');
    try {
      if (order.paymentStatus === 'PENDING') {
        await shopRequest(`payments?orderId=${encodeURIComponent(order.id)}`);
      } else {
        const res = await shopRequest<{ redirectUrl?: string }>('payments', {
          orderId: order.id,
          method: 'MOMO',
          idempotencyKey: crypto.randomUUID(),
        });
        if (res.redirectUrl) {
          window.location.assign(res.redirectUrl);
          return;
        }
      }
      loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify payment.');
    } finally {
      setActionBusy(false);
    }
  }

  async function submitFeedback(e: FormEvent) {
    e.preventDefault();
    if (!order) return;
    setActionBusy(true);
    setError('');
    setActionNotice('');
    try {
      await shopRequest('engagement/reviews', {
        name: shop.user?.name || 'Pupu Customer',
        rating,
        message: reviewMsg,
      });
      setReviewMsg('');
      setActionNotice(shop.t('Thank you! Your feedback has been submitted for review.', 'Murakoze! Igitekerezo cyanyu cyakiriwe.'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setActionBusy(false);
    }
  }

  async function submitRefund(e: FormEvent) {
    e.preventDefault();
    if (!order) return;
    setActionBusy(true);
    setError('');
    setActionNotice('');
    try {
      const updated = await shopRequest<Order>('orders', { action: 'refund', orderId: order.id, reason: refundReason, ...(guestToken ? { token: guestToken } : {}) }, 'PATCH');
      setOrder(updated);
      setRefundReason('');
      setActionNotice(shop.t('Refund / issue claim submitted. Our Kigali team will review and contact you.', 'Ubusabe bwo gusubizwa bwakiriwe.'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit refund claim.');
    } finally {
      setActionBusy(false);
    }
  }

  if (!guestToken && !guestEmail && !shop.userLoading && !shop.user) {
    return (
      <main className="flower-page">
        <h1>{shop.t('Order Tracking', 'Gukurikirana indabo')}</h1>
        <div className="flower-panel">
          <p>
            <Link href={`/login?next=${encodeURIComponent(`/tracking/${orderId}`)}`} style={{ textDecoration: 'underline', fontWeight: 500 }}>
              {shop.t('Sign in', 'Injira')}
            </Link>{' '}
            {shop.t('to view live tracking for this order.', 'kugira ngo urebe aho indabo zawe zigeze.')}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flower-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb" style={{ maxWidth: 920, margin: '0 auto 14px' }}>
        <Link href="/tracking">{shop.t('My Orders', 'Ibyo natumije')}</Link>
        <span aria-hidden="true">/</span>
        <span>#{orderId}</span>
      </nav>

      {(shop.userLoading || loading) && !order && <div aria-busy="true" style={{ maxWidth: 920, margin: '0 auto', minHeight: 80 }} />}
      {error && <p role="alert" className="flower-error" style={{ maxWidth: 920, margin: '0 auto 12px' }}>{error}</p>}
      {actionNotice && <p role="status" className="flower-success" style={{ maxWidth: 920, margin: '0 auto 12px' }}>{actionNotice}</p>}

      {order && (
        <div style={{ maxWidth: 920, margin: '0 auto' }}>
          <section className="kikuu-card" aria-label="Order tracking">
            <div className="kikuu-card-head">
              <div>
                <strong>{shop.t('Order No', 'Nimero y’itumiza')}:</strong> {order.id}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <Link href="/contact" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Headphones size={15} /> {shop.t('Customer Service', 'Ubufasha')}
                </Link>
                <button type="button" className="text-link" onClick={() => loadOrder(false)} disabled={loading}>
                  {shop.t('Refresh updates', 'Reba amakuru mashya')}
                </button>
              </div>
            </div>

            <div className="kikuu-card-status">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <h1>{friendlyOrderStatus(order.status, shop.t)}</h1>
                <span className={`status-pill ${order.paymentStatus === 'PAID' ? 'paid' : 'unpaid'}`}>
                  {localLabel(order.paymentStatus, shop.language)}
                </span>
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--flower-ink-soft)' }}>
                <MapPin size={16} /> {order.zoneName}
              </span>
            </div>

            {order.status !== 'CANCELLED' && order.paymentStatus !== 'PAID' && (
              <div style={{ margin: '8px 28px 16px', padding: '14px 18px', background: '#fef9ec', border: '1px solid #f3e2b3', borderRadius: 6, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ fontSize: 14 }}>
                  <strong>{shop.t('Payment Pending', 'Kwishyura biracyategereje')}:</strong>{' '}
                  {shop.onlinePayments
                    ? shop.t('Complete payment to move your bouquet into preparation.', 'Ishyura kugira ngo indabo zawe zitangire gutegurwa.')
                    : shop.t('Our Kigali team will confirm your payment details shortly.', 'Ikipe yacu i Kigali izakwemeza ibyo kwishyura vuba.')}
                </span>
                {shop.onlinePayments && (
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button type="button" className="flower-chip" disabled={actionBusy} onClick={() => void verifyOrRetry()}>
                      {order.paymentStatus === 'PENDING' ? shop.t('Verify Payment', 'Suzuma ko byishyuwe') : shop.t('Pay Online', 'Ishyura kuri interineti')}
                    </button>
                  </div>
                )}
              </div>
            )}

            <ol className="kikuu-timeline">
              {[...order.updates].reverse().map((u, idx) => (
                <li key={u.id} className={`kikuu-timeline-item ${idx === 0 ? 'latest' : ''}`}>
                  <span className="kikuu-timeline-dot" aria-hidden="true" />
                  <p className="kikuu-timeline-msg">
                    <span>【{friendlyOrderStatus(u.status, shop.t)}】</span> {u.message}
                  </p>
                  <time className="kikuu-timeline-time">
                    {new Date(u.createdAt).toLocaleString(shop.language === 'rw' ? 'rw-RW' : 'en-GB', { timeZone: 'Africa/Kigali' })}
                  </time>
                </li>
              ))}
            </ol>

            <div className="kikuu-package">
              <strong style={{ fontSize: 15 }}>
                {order.items.reduce((sum, item) => sum + item.quantity, 0)}{' '}
                {shop.t('item(s) in the package', 'indabo ziri muri iri tumiza')} · {money(order.total)}
              </strong>
              <div className="kikuu-package-items">
                {order.items.map(i => {
                  const prod = shop.products.find(p => p.name === i.name);
                  return (
                    <div key={i.id} className="kikuu-package-item">
                      {prod?.image && <img src={prod.image} alt={i.name} />}
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14.5 }}>{i.name}</div>
                        <div style={{ fontSize: 13.5, color: 'var(--flower-ink-soft)' }}>
                          {money(i.price)} × {i.quantity}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--flower-border)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, fontSize: 14, color: 'var(--flower-ink-soft)' }}>
                <div><strong style={{ color: 'var(--flower-foreground)' }}>{shop.t('Delivery Date', 'Itariki')}:</strong> {order.deliveryDate}</div>
                {order.recipientName && <div><strong style={{ color: 'var(--flower-foreground)' }}>{shop.t('Recipient', 'Uwo zigenewe')}:</strong> {order.recipientName}</div>}
                {order.address && <div><strong style={{ color: 'var(--flower-foreground)' }}>{shop.t('Address', 'Aderesi')}:</strong> {order.address}</div>}
                {order.gift && <div><strong style={{ color: 'var(--flower-foreground)' }}>{shop.t('Gift Note', 'Ubutumwa')}:</strong> {order.gift}</div>}
              </div>
            </div>
          </section>

          {(order.status === 'DELIVERED' || order.paymentStatus === 'PAID') && (
            <div id="post-delivery" className="flower-columns" style={{ marginTop: 24 }}>
              <form className="flower-panel flower-form" onSubmit={submitFeedback}>
                <h2 style={{ marginTop: 0 }}>{shop.t('Leave Feedback', 'Tanga igitekerezo')}</h2>
                <div>
                  <span style={{ display: 'block', marginBottom: 8 }}>{shop.t('Rating', 'Amanota')}</span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} role="radiogroup" aria-label={shop.t('Rating', 'Amanota')}>
                    {[1, 2, 3, 4, 5].map(n => (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={rating === n}
                        aria-label={`${n} out of 5 stars`}
                        onClick={() => setRating(n)}
                        style={{ background: 'none', border: 0, padding: 4, cursor: 'pointer', color: n <= rating ? '#d97706' : 'var(--flower-border)' }}
                      >
                        <Star size={26} fill={n <= rating ? '#d97706' : 'none'} />
                      </button>
                    ))}
                    <span style={{ marginLeft: 8, fontSize: 14, color: 'var(--flower-ink-soft)' }}>{rating} / 5</span>
                  </div>
                </div>
                <label>
                  {shop.t('Your review', 'Uko wabonye serivisi yacu')}
                  <textarea value={reviewMsg} onChange={e => setReviewMsg(e.target.value)} minLength={10} maxLength={1500} required placeholder={shop.t('Share how the bouquet and delivery felt…', 'Tubwire uko wakiriye indabo…')} />
                </label>
                <button type="submit" className="primary-button" disabled={actionBusy}>
                  {shop.t('Submit Feedback', 'Ohereza igitekerezo')}
                </button>
              </form>

              <form className="flower-panel flower-form" onSubmit={submitRefund}>
                <h2 style={{ marginTop: 0 }}>{shop.t('Claim Refund / Report Issue', 'Saba gusubizwa cyangwa garagaza ikibazo')}</h2>
                <label>
                  {shop.t('Describe the issue', 'Sobanura ikibazo cyabaye')}
                  <textarea value={refundReason} onChange={e => setRefundReason(e.target.value)} minLength={5} maxLength={500} required placeholder={shop.t('Tell us what happened so our Kigali team can resolve it…', 'Sobanura ikibazo kugira ngo ikipe yacu igikemure…')} />
                </label>
                <button type="submit" className="flower-chip" disabled={actionBusy}>
                  {shop.t('Submit Refund Claim', 'Ohereza ubusabe bwo gusubizwa')}
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
