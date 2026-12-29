'use client';
import { localLabel } from '@/lib/flowers/locale';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Clock, Sparkles, Star } from 'lucide-react';
import { useShop, shopRequest } from './shop-context';
import { kigaliDate, occasions } from '@/lib/flowers/validation';

export function Field({ name, label, type = 'text', required = true, maxLength = 200, defaultValue = '' }: { name: string; label: string; type?: string; required?: boolean; maxLength?: number; defaultValue?: string }) {
  return <label>{label}<input name={name} type={type} required={required} maxLength={maxLength} defaultValue={defaultValue} /></label>;
}

const BOOKING_SLOTS = [
  'Morning · 09:00–12:00',
  'Afternoon · 12:00–16:00',
  'Late Afternoon · 16:00–18:00',
] as const;

type BookingRecord = { id: string; date: string; timeSlot?: string; occasion: string; status: string; message: string };
type SubscriptionRecord = { id: string; kind: string; planName?: string; frequency?: string; active: boolean; message: string };

export function EngagementForm({
  kind,
  defaultSubKind = 'NEWSLETTER',
  defaultPlanName = '',
  defaultFrequency = '',
}: {
  kind: 'bookings' | 'reviews' | 'subscriptions';
  defaultSubKind?: 'NEWSLETTER' | 'FLOWERS' | 'CORPORATE';
  defaultPlanName?: string;
  defaultFrequency?: string;
}) {
  const shop = useShop();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [subKind, setSubKind] = useState(defaultSubKind);
  const [planName, setPlanName] = useState(defaultPlanName);
  const [frequency, setFrequency] = useState(defaultFrequency);
  const [reviewRating, setReviewRating] = useState(5);
  const [myBookings, setMyBookings] = useState<BookingRecord[]>([]);
  const [mySubs, setMySubs] = useState<SubscriptionRecord[]>([]);

  useEffect(() => {
    setSubKind(defaultSubKind);
  }, [defaultSubKind]);
  useEffect(() => {
    setPlanName(defaultPlanName);
  }, [defaultPlanName]);
  useEffect(() => {
    setFrequency(defaultFrequency);
  }, [defaultFrequency]);

  const loadMine = () => {
    if (!shop.user) {
      setMyBookings([]);
      setMySubs([]);
      return;
    }
    if (kind === 'bookings') {
      shopRequest<BookingRecord[]>('engagement/bookings').then(setMyBookings).catch(() => undefined);
    } else if (kind === 'subscriptions') {
      shopRequest<SubscriptionRecord[]>('engagement/subscriptions').then(setMySubs).catch(() => undefined);
    }
  };

  useEffect(() => {
    loadMine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, shop.user?.id]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setBusy(true);
    setStatus('');
    setError('');
    try {
      const payload =
        kind === 'reviews'
          ? { ...data, rating: Number(data.rating) }
          : kind === 'subscriptions'
            ? { ...data, kind: subKind, planName, frequency, active: data.active === 'on' }
            : data;
      await shopRequest(`engagement/${kind}`, payload);
      setStatus(
        shop.t(
          kind === 'bookings'
            ? 'Your booking request was received. We will confirm availability with you.'
            : kind === 'reviews'
              ? 'Thank you. Your review has been submitted for moderation.'
              : 'Your subscription preference has been saved. Renewals are sent as payment links—no automatic debit is taken.',
          kind === 'bookings'
            ? 'Ubusabe bwakiriwe. Tuzakwemeza gahunda.'
            : kind === 'reviews'
              ? 'Murakoze. Igitekerezo cyawe cyakiriwe.'
              : 'Ibyo wahisemo byabitswe. Nta mafaranga ahita avaho.',
        ),
      );
      form.reset();
      loadMine();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit.');
    } finally {
      setBusy(false);
    }
  }

  const nextRoute = kind === 'bookings' ? '/booking' : kind === 'reviews' ? '/gallery-reviews' : '/corporate-subscriptions';

  return (
    <>
      {shop.user ? (
        <p style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--flower-primary)', fontWeight: 500 }}>
            <CheckCircle2 size={16} />
            {shop.t('Signed in as', 'Winjiye nka')} {shop.user.name || shop.user.email}
          </span>
          <Link href="/tracking" className="text-link">
            {shop.t('View my orders & bookings', 'Reba ibyo natumije n’amahugurwa')} →
          </Link>
        </p>
      ) : !shop.userLoading ? (
        <p>
          {kind === 'bookings' ? (
            <>
              {shop.t('No account needed to book ·', 'Ntibisaba konti kugira ngo usabe gahunda ·')}{' '}
              <Link href={`/login?next=${encodeURIComponent(nextRoute)}`}>{shop.t('Sign in', 'Injira')}</Link>
            </>
          ) : (
            <>
              <Link href={`/login?next=${encodeURIComponent(nextRoute)}`}>{shop.t('Sign in', 'Injira')}</Link>{' '}
              {shop.t('to submit and manage your requests.', 'kugira ngo wohereze kandi ukurikirane ubusabe.')}
            </>
          )}
        </p>
      ) : null}
      <form key={shop.user?.id || 'guest'} className="flower-form" onSubmit={submit}>
        {kind !== 'subscriptions' && <Field name="name" label={shop.t('Your name', 'Amazina yawe')} defaultValue={shop.user?.name || ''} />}
        {kind !== 'reviews' && <Field name="email" type="email" label={shop.t('Email', 'Imeyili')} defaultValue={shop.user?.email || ''} />}
        {kind === 'bookings' && (
          <>
            <Field name="phone" type="tel" label={shop.t('Phone', 'Telefoni')} defaultValue={shop.user?.phone || ''} />
            <label>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={14} /> {shop.t('Preferred date (Mon–Sat default studio hours)', 'Itariki wifuza')}
              </span>
              <input type="date" name="date" min={kigaliDate(new Date(Date.now() + 86400000))} required />
            </label>
            <label>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Clock size={14} /> {shop.t('Preferred consultation slot', 'Igihe wifuza')}
              </span>
              <select name="timeSlot" defaultValue={BOOKING_SLOTS[0]}>
                {BOOKING_SLOTS.map(slot => (
                  <option key={slot} value={slot}>{slot}</option>
                ))}
              </select>
            </label>
            <label>
              {shop.t('Occasion', 'Ibirori')}
              <select name="occasion">
                {occasions.map(o => (
                  <option key={o} value={o}>{localLabel(o, shop.language)}</option>
                ))}
              </select>
            </label>
          </>
        )}
        {kind === 'reviews' && (
          <div>
            <span style={{ display: 'block', marginBottom: 8, fontSize: 14 }}>{shop.t('Rating', 'Amanota')}</span>
            <input type="hidden" name="rating" value={reviewRating} />
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} role="radiogroup" aria-label={shop.t('Rating', 'Amanota')}>
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={reviewRating === n}
                  aria-label={`${n} out of 5 stars`}
                  onClick={() => setReviewRating(n)}
                  style={{ background: 'none', border: 0, padding: 4, cursor: 'pointer', color: n <= reviewRating ? '#d97706' : 'var(--flower-border)' }}
                >
                  <Star size={26} fill={n <= reviewRating ? '#d97706' : 'none'} />
                </button>
              ))}
              <span style={{ marginLeft: 8, fontSize: 14, color: 'var(--flower-ink-soft)' }}>{reviewRating} / 5</span>
            </div>
          </div>
        )}
        {kind === 'subscriptions' && (
          <>
            <label>
              {shop.t('I am interested in', 'Ibyo nifuza')}
              <select name="kind" value={subKind} onChange={e => setSubKind(e.target.value as 'NEWSLETTER' | 'FLOWERS' | 'CORPORATE')}>
                <option value="NEWSLETTER">Newsletter</option>
                <option value="FLOWERS">{shop.t('Regular flowers', 'Indabo zihoraho')}</option>
                <option value="CORPORATE">{shop.t('Corporate flowers', 'Indabo z’ibigo')}</option>
              </select>
            </label>
            {subKind !== 'NEWSLETTER' && (
              <>
                <label>
                  {shop.t('Delivery frequency', 'Inshuro zo kuzigeza')}
                  <select value={frequency} onChange={e => setFrequency(e.target.value)}>
                    <option value="">{shop.t('Select frequency', 'Hitamo inshuro')}</option>
                    <option value="Weekly">{shop.t('Weekly', 'Buri cyumweru')}</option>
                    <option value="Bi-weekly">{shop.t('Every 2 weeks', 'Buri byumweru bibiri')}</option>
                    <option value="Monthly">{shop.t('Monthly', 'Buri kwezi')}</option>
                  </select>
                </label>
                <label>
                  {shop.t('Selected plan or arrangement style (optional)', 'Ubwoko wifuza')}
                  <input type="text" maxLength={80} value={planName} onChange={e => setPlanName(e.target.value)} placeholder={shop.t('e.g. Reception Desk Blooms', 'urugero: Indabo zo mu biro')} />
                </label>
              </>
            )}
            <label>
              <span>
                <input type="checkbox" name="active" defaultChecked />{' '}
                {shop.t('Subscribe (uncheck to unsubscribe)', 'Kwiyandikisha (kuraho akamenyetso niba ushaka kubihagarika)')}
              </span>
            </label>
          </>
        )}
        <label>
          {shop.t('Your message', 'Ubutumwa bwawe')}
          <textarea name="message" maxLength={kind === 'reviews' ? 1500 : 2000} minLength={kind === 'reviews' ? 10 : 5} required={kind !== 'subscriptions'} />
        </label>
        <p><Link href="/privacy">{shop.t('How we use your information', 'Uko dukoresha amakuru yawe')}</Link></p>
        <button className="primary-button" disabled={busy}>{busy ? shop.t('Sending…', 'Birimo koherezwa…') : shop.t('Submit', 'Ohereza')}</button>
        <p role="status" className="flower-success">{status}</p>
        <p role="alert" className="flower-error">{error}</p>
      </form>

      {kind === 'bookings' && myBookings.length > 0 && (
        <section style={{ marginTop: 36 }} aria-label={shop.t('My booking requests', 'Gahunda nasabye')}>
          <h2>{shop.t('My booking requests', 'Gahunda nasabye')}</h2>
          <div className="flower-cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
            {myBookings.map(b => (
              <article className="flower-panel" key={b.id}>
                <span className="eyebrow">{b.status}</span>
                <h3>{localLabel(b.occasion, shop.language)}</h3>
                <p>{b.date}{b.timeSlot ? ` · ${b.timeSlot}` : ''}</p>
                <p style={{ fontSize: 13 }}>{b.message}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {kind === 'subscriptions' && mySubs.length > 0 && (
        <section style={{ marginTop: 36 }} aria-label={shop.t('My subscriptions', 'Ibyo niyandikishijemo')}>
          <h2>{shop.t('Your saved preferences', 'Ibyo wahisemo')}</h2>
          <div className="flower-cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
            {mySubs.map(s => (
              <article className="flower-panel" key={s.id}>
                <span className="eyebrow">{s.active ? shop.t('ACTIVE', 'BIRAKORA') : shop.t('PAUSED', 'BYAHAGAZE')}</span>
                <h3>{s.planName || s.kind}</h3>
                {s.frequency && <p>{shop.t('Frequency', 'Inshuro')}: {s.frequency}</p>}
                {s.message && <p style={{ fontSize: 13 }}>{s.message}</p>}
                <small>{shop.t('Renewals are confirmed via payment link or invoice.', 'Kwishyura bishyirwa mu bikorwa hakoreshejwe inyemezabwishyu.')}</small>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export type Article = { id: string; slug: string; title: string; titleRw: string; body: string; bodyRw: string; kind: string; createdAt?: string };
export type Review = { id: string; name: string; rating: number; message: string; verifiedPurchase?: boolean; createdAt?: string };

export function PublishedContent({ kind }: { kind: 'articles' | 'reviews' | 'offers' }) {
  const shop = useShop();
  const [entries, setEntries] = useState<(Article | Review)[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const cacheKey = `pupu-content-${kind}`;
    let hadCache = false;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        setEntries(JSON.parse(cached) as (Article | Review)[]);
        setLoading(false);
        hadCache = true;
      }
    } catch { /* Ignore cache errors */ }
    if (!hadCache) setLoading(true);
    shopRequest<(Article | Review)[]>(`engagement/${kind === 'offers' ? 'articles' : kind}`)
      .then(data => {
        if (active) {
          const filtered = data.filter(item => !('kind' in item) || item.kind === (kind === 'offers' ? 'OFFER' : 'BLOG'));
          setEntries(filtered);
          try { sessionStorage.setItem(cacheKey, JSON.stringify(filtered)); } catch { /* Ignore */ }
        }
      })
      .catch(() => {
        if (active && !hadCache) setError('Content is temporarily unavailable. Please try again later.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [kind]);

  if (loading && !entries.length) return <div aria-busy="true" style={{ minHeight: 80 }} />;
  if (error) return <p role="alert">{error}</p>;
  return (
    <>
      {!entries.length && (
        <p>{shop.t('There is nothing published here yet. Please check back soon.', 'Nta makuru aratangazwa hano. Uzagaruke vuba.')}</p>
      )}
      {entries.map(entry => (
        <article className="flower-panel" key={entry.id}>
          {'rating' in entry ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <h2>{entry.name}</h2>
                {entry.verifiedPurchase && (
                  <span className="flower-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, margin: 0 }}>
                    <CheckCircle2 size={13} /> {shop.t('Verified buyer', 'Umuguzi wemejwe')}
                  </span>
                )}
              </div>
              <p aria-label={`${entry.rating} out of 5`}>{'★'.repeat(entry.rating)}</p>
              <p>{entry.message}</p>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Sparkles size={12} /> {entry.kind}
                </span>
                {entry.createdAt && (
                  <small style={{ color: 'var(--flower-muted-foreground)' }}>
                    {new Date(entry.createdAt).toLocaleDateString(shop.language === 'rw' ? 'rw-RW' : 'en-GB', { timeZone: 'Africa/Kigali' })}
                  </small>
                )}
              </div>
              <h2>{shop.language === 'rw' && entry.titleRw ? entry.titleRw : entry.title}</h2>
              <p style={{ whiteSpace: 'pre-wrap' }}>
                {shop.language === 'rw' && entry.bodyRw ? entry.bodyRw : entry.body}
              </p>
            </>
          )}
        </article>
      ))}
    </>
  );
}
