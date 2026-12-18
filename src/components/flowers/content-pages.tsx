'use client';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useShop, shopRequest } from './shop-context';
import { servicePages } from '@/lib/flowers/pages';
import { money, previewProducts } from '@/lib/flowers/types';
import { EngagementForm, Field, PublishedContent } from './forms';
import { siteConfig } from '@/config/site.config';
import SocialLinks from '@/components/brand/SocialLinks';

type GalleryItem = {
  id: string;
  title: string;
  titleRw: string;
  category: string;
  image: string;
  caption: string;
};

const SUBSCRIPTION_PLANS = [
  { id: 'weekly', nameEn: 'Weekly Studio Refresh', nameRw: 'Buri cyumweru', freq: 'Weekly', descEn: 'Fresh seasonal stems delivered every Monday morning for reception desks, lounges or dining tables.', descRw: 'Indabo nshya buri wa mbere mu gitondo ku meza cyangwa mu biro.' },
  { id: 'biweekly', nameEn: 'Bi-Weekly Harmony', nameRw: 'Buri byumweru bibiri', freq: 'Bi-weekly', descEn: 'Curated arrangements every two weeks, ideal for homes, boutiques and client meeting rooms.', descRw: 'Indabo ziteguye neza buri byumweru bibiri.' },
  { id: 'monthly', nameEn: 'Monthly Signature', nameRw: 'Buri kwezi', freq: 'Monthly', descEn: 'A statement seasonal bouquet once a month, with flexible Kigali scheduling and payment links.', descRw: 'Indabo zihariye rimwe mu kwezi.' },
] as const;

export function ContentPage({ page }: { page: string }) {
  const shop = useShop();
  const [selectedPlan, setSelectedPlan] = useState<{ name: string; freq: string }>({ name: '', freq: 'Weekly' });
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [galleryCategory, setGalleryCategory] = useState('ALL');

  useEffect(() => {
    if (page !== 'gallery-reviews') return;
    let active = true;
    shopRequest<GalleryItem[]>('engagement/gallery')
      .then(items => { if (active) setGallery(items); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [page]);

  if (page in servicePages) {
    const data = servicePages[page as keyof typeof servicePages];
    return (
      <main className="flower-page">
        <div className="flower-columns">
          <div>
            <span className="eyebrow">PUPU FLOWERS</span>
            <h1>{shop.t(data.title[0], data.title[1])}</h1>
            <p className="lead">{shop.t(data.intro[0], data.intro[1])}</p>
            <p>{shop.t(data.body[0], data.body[1])}</p>
            <Link className="primary-button" href={page === 'about' ? '/shop' : '/booking'}>
              {shop.t(page === 'about' ? 'Explore the flowers' : 'Plan your flowers', page === 'about' ? 'Reba indabo' : 'Tegura indabo zawe')} ↗
            </Link>
          </div>
          <img src={`/images/pupu-${data.image}.webp`} alt={data.title[0]} width={700} height={700} />
        </div>

        {page === 'corporate-subscriptions' && (
          <section style={{ marginTop: 48 }}>
            <span className="eyebrow">{shop.t('SUBSCRIPTION PLANS', 'GAHUNDA ZO KWIYANDIKISHA')}</span>
            <h2>{shop.t('Let’s make it a regular thing.', 'Indabo zihoraho.')}</h2>
            <p>{shop.t('Choose a cadence below to prefill your enquiry. Quotes and renewal payment links are tailored to your space.', 'Hitamo gahunda ikunogeye. Ibiciro n’uburyo bwo kwishyura byemezwa hakurikijwe ibyo wifuza.')}</p>
            <div className="flower-cards" style={{ margin: '24px 0 36px' }}>
              {SUBSCRIPTION_PLANS.map(plan => (
                <article className="flower-panel" key={plan.id} style={{ margin: 0 }}>
                  <span className="eyebrow">{plan.freq}</span>
                  <h3>{shop.t(plan.nameEn, plan.nameRw)}</h3>
                  <p style={{ fontSize: 13 }}>{shop.t(plan.descEn, plan.descRw)}</p>
                  <p style={{ fontWeight: 500, fontSize: 13 }}>{shop.t('Enquire for custom quote', 'Baza igiciro')}</p>
                  <button
                    type="button"
                    className="flower-chip"
                    onClick={() => setSelectedPlan({ name: plan.nameEn, freq: plan.freq })}
                  >
                    {shop.t('Select plan', 'Hitamo iyi gahunda')}
                  </button>
                </article>
              ))}
            </div>
            <EngagementForm
              kind="subscriptions"
              defaultSubKind="CORPORATE"
              defaultPlanName={selectedPlan.name}
              defaultFrequency={selectedPlan.freq}
            />
          </section>
        )}
      </main>
    );
  }

  if (page === 'booking') {
    return (
      <main className="flower-page">
        <span className="eyebrow">{shop.t('CONSULTATIONS & EVENTS', 'GAHUNDA Z’IBIRORI')}</span>
        <h1>{shop.t('Booking', 'Gufata gahunda')}</h1>
        <p className="lead">{shop.t('Tell us about your moment.', 'Tubwire ibirori byawe.')}</p>
        <p>{shop.t('Choose a preferred date and consultation time slot. Availability and pricing will be confirmed by our Kigali team.', 'Hitamo itariki n’isaha wifuza. Ikipe yacu i Kigali izakwemeza gahunda n’igiciro.')}</p>
        <EngagementForm kind="bookings" />
      </main>
    );
  }

  if (page === 'delivery') {
    return (
      <main className="flower-page">
        <span className="eyebrow">{shop.t('KIGALI DELIVERY', 'KUGEZA INDABO I KIGALI')}</span>
        <h1>{shop.t('Delivery Information', 'Amakuru yo kugeza indabo')}</h1>
        <p>{shop.t('Delivery in Kigali is priced by zone. Choose your zone at checkout and include a reachable recipient phone number. Your requested date is confirmed by the team.', 'Kugeza indabo i Kigali byishyurwa hakurikijwe aho zijya. Hitamo aho uzigezwaho kandi ushyiremo telefoni y’uwo zigenewe. Itariki yemezwa n’ikipe yacu.')}</p>
        {shop.zones.length ? (
          <table className="flower-table">
            <thead>
              <tr>
                <th>{shop.t('Zone', 'Agace')}</th>
                <th>{shop.t('Charge', 'Igiciro')}</th>
              </tr>
            </thead>
            <tbody>
              {shop.zones.map(z => (
                <tr key={z.id}>
                  <td>{z.name}</td>
                  <td>{money(z.charge)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>{shop.t('Contact us to confirm delivery coverage and charges.', 'Twandikire kugira ngo twemeze aho tugeza indabo n’ibiciro.')}</p>
        )}
        <p><Link href="/tracking">{shop.t('Track your order', 'Kurikirana ibyo watumije')} →</Link></p>
        <Link href="/contact">{shop.t('Ask about delivery', 'Baza ibyerekeye kugeza indabo')}</Link>
      </main>
    );
  }

  if (page === 'gallery-reviews') {
    const items: GalleryItem[] = gallery.length
      ? gallery
      : previewProducts.map(p => ({
          id: p.id,
          title: p.name,
          titleRw: p.nameRw,
          category: 'BOUQUET',
          image: p.image,
          caption: p.note || shop.t('Inspiration', 'Icyitegererezo'),
        }));
    const visibleItems = galleryCategory === 'ALL' ? items : items.filter(i => i.category === galleryCategory);

    return (
      <main className="flower-page">
        <span className="eyebrow">{shop.t('STUDIO ARCHIVE', 'AMAFOTO Y’INDABO')}</span>
        <h1>{shop.t('Gallery & Reviews', 'Amafoto n’ibitekerezo')}</h1>
        <p>{shop.t('Floral inspiration and real celebrations across Kigali.', 'Ingero z’indabo n’ibirori byiza i Kigali.')}</p>

        <div className="flower-tabs" role="group" aria-label={shop.t('Filter gallery by category', 'Hitamo ubwoko')}>
          {(['ALL', 'BOUQUET', 'WEDDING', 'EVENT', 'CORPORATE'] as const).map(cat => (
            <button key={cat} type="button" aria-pressed={galleryCategory === cat} onClick={() => setGalleryCategory(cat)}>
              {cat === 'ALL' ? shop.t('All', 'Byose') : cat}
            </button>
          ))}
        </div>

        <div className="flower-cards">
          {visibleItems.map(item => (
            <figure key={item.id}>
              <img src={item.image} alt={shop.language === 'rw' && item.titleRw ? item.titleRw : item.title} width={700} height={700} loading="lazy" />
              <figcaption style={{ marginTop: 8 }}>
                <strong>{shop.language === 'rw' && item.titleRw ? item.titleRw : item.title}</strong>
                {item.caption && <span style={{ display: 'block', fontSize: 12, color: 'var(--flower-ink-soft)' }}>{item.caption}</span>}
              </figcaption>
            </figure>
          ))}
        </div>

        <h2 style={{ marginTop: 48 }}>{shop.t('Customer reviews', 'Ibitekerezo by’abakiriya')}</h2>
        <PublishedContent kind="reviews" />
        <h2 style={{ marginTop: 36 }}>{shop.t('Share your experience', 'Sangiza abandi uko byagenze')}</h2>
        <EngagementForm kind="reviews" />
      </main>
    );
  }

  if (page === 'blog' || page === 'offers') {
    return (
      <main className="flower-page">
        <span className="eyebrow">{page === 'blog' ? shop.t('EDITORIAL', 'INKURU') : shop.t('SEASONAL OFFERS', 'AMATURO YIHARIYE')}</span>
        <h1>{page === 'blog' ? shop.t('Notes from Pupu', 'Amakuru ya Pupu') : shop.t('Offers', 'Amaturo yihariye')}</h1>
        <PublishedContent kind={page === 'blog' ? 'articles' : 'offers'} />
      </main>
    );
  }

  if (page === 'newsletter') {
    return (
      <main className="flower-page">
        <span className="eyebrow">NEWSLETTER</span>
        <h1>{shop.t('A little bloom in your inbox.', 'Amakuru y’indabo kuri imeyili.')}</h1>
        <p>{shop.t('Choose what you would like to hear about. You can return here to unsubscribe.', 'Hitamo amakuru wifuza. Ushobora kugaruka hano kugira ngo uhagarike kwiyandikisha.')}</p>
        <EngagementForm kind="subscriptions" />
      </main>
    );
  }

  return <Policy page={page} />;
}

function Policy({ page }: { page: string }) {
  const shop = useShop();
  return (
    <main className="flower-page">
      <h1>{page === 'privacy' ? shop.t('Privacy', 'Ibanga ry’amakuru') : page === 'returns' ? shop.t('Returns & cancellations', 'Gusubiza no guhagarika') : shop.t('Terms', 'Amabwiriza')}</h1>
      {page === 'privacy' ? (
        <>
          <p>{shop.t('We use the contact, delivery and gift information you submit to respond to enquiries and handle your requests. Your account also stores your orders, bookings, reviews and subscription preferences.', 'Dukoresha amakuru y’itumanaho, aderesi n’ubutumwa ku mpano kugira ngo dusubize ibibazo kandi dukurikirane ubusabe. Konti ibika ibyo watumije, gahunda, ibitekerezo n’ibyo wiyandikishijeho.')}</p>
          <p>{shop.t('Your shopping bag and session use secure HTTP-only cookies linked to our database. Published reviews display the name and message you submit after moderation.', 'Igikapu cyawe n’amakuru yo kwinjira bibikwa hakoreshejwe cookies zitekanye zihujwe na database yacu. Ibitekerezo byemejwe bigaragaza amazina n’ubutumwa watanze.')}</p>
          <p>{shop.t('Contact us about access to or removal of your information. Newsletter preferences can be changed on the newsletter page.', 'Twandikire ku birebana no kubona cyangwa gusiba amakuru yawe. Ibyo wiyandikishijeho ubihindurira ku rupapuro rwa newsletter.')}</p>
        </>
      ) : (
        <>
          <p>{shop.t('An order or booking request is not a payment receipt or a confirmed delivery. We confirm availability, pricing and delivery arrangements before fulfilment.', 'Ubusabe bw’indabo cyangwa gahunda si inyemezabwishyu kandi ntibwemeza ko indabo zoherejwe. Twemeza izihari, igiciro n’uburyo bwo kuzigeza aho zijya.')}</p>
          <p>{shop.t('For changes, cancellations or concerns about an arrangement, contact us with your order reference. Refund, substitution and cancellation conditions must be agreed with the team before payment.', 'Ku mpinduka, guhagarika cyangwa ikibazo ku ndabo, twandikire utange nimero y’ibyo watumije. Amabwiriza yo gusubizwa amafaranga, gusimbuza no guhagarika yemezwa n’ikipe mbere yo kwishyura.')}</p>
        </>
      )}
      <p><Link href="/contact">{shop.t('Contact Pupu Flowers', 'Twandikire Pupu Flowers')} →</Link></p>
    </main>
  );
}

export function ContactPage() {
  const shop = useShop();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const result = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const data = await result.json();
      if (!result.ok) throw new Error(data.error);
      setMessage(shop.t('Thank you. Your message has been received.', 'Murakoze. Ubutumwa bwawe bwakiriwe.'));
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send.');
    } finally {
      setBusy(false);
    }
  }

  const map = process.env.NEXT_PUBLIC_MAPS_EMBED_URL;
  return (
    <main className="flower-page">
      <span className="eyebrow">PUPU FLOWERS</span>
      <h1>{shop.t('Let’s talk flowers.', 'Tuganire ku ndabo.')}</h1>
      <div className="flower-columns">
        <div>
          <p className="lead">{shop.t('A question, a special request, a beautiful idea.', 'Ikibazo, ubusabe bwihariye cyangwa igitekerezo cyiza.')}</p>
          <form className="flower-form" onSubmit={submit}>
            <Field name="name" label={shop.t('Your name', 'Amazina yawe')} />
            <Field name="email" type="email" label="Email" />
            <Field name="subject" label={shop.t('Subject', 'Impamvu')} maxLength={150} />
            <label>
              {shop.t('Message', 'Ubutumwa')}
              <textarea name="message" required minLength={5} maxLength={5000} />
            </label>
            <button className="primary-button" disabled={busy}>
              {busy ? shop.t('Sending…', 'Birimo koherezwa…') : shop.t('Send message', 'Ohereza ubutumwa')}
            </button>
            <p role="status" className="flower-success">{message}</p>
            <p role="alert" className="flower-error">{error}</p>
          </form>
        </div>

        <aside className="flower-panel">
          <h2>Kigali, Rwanda</h2>
          {siteConfig.contact.address && <p>{siteConfig.contact.address}</p>}
          {siteConfig.contact.phone && <p><a href={`tel:${siteConfig.contact.phone}`}>{siteConfig.contact.phone}</a></p>}
          {siteConfig.contact.email && <p><a href={`mailto:${siteConfig.contact.email}`}>{siteConfig.contact.email}</a></p>}
          {siteConfig.contact.whatsapp && (
            <p style={{ marginTop: 16 }}>
              <a
                className="primary-button"
                href={`https://wa.me/${siteConfig.contact.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {shop.t('Chat on WhatsApp', 'Vugana natwe kuri WhatsApp')} ↗
              </a>
            </p>
          )}
          <div style={{ marginTop: 16 }}>
            <SocialLinks />
          </div>
          {map && /^https:\/\/(www\.)?google\.com\/maps\/embed/.test(map) && (
            <iframe
              style={{ marginTop: 20, borderRadius: 4 }}
              src={map}
              title="Pupu Flowers location on Google Maps"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          )}
        </aside>
      </div>
    </main>
  );
}
