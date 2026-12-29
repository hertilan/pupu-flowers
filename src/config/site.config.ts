/**
 * Project configuration — the single place to brand this template.
 *
 * Everything user-facing (name, logo, colors, contact info, social links,
 * SEO, emails, legal names, locale defaults) is read from here.
 * Empty strings / nulls hide the related UI (e.g. a social icon or phone row).
 */

export type SocialLinks = {
  facebook: string;
  instagram: string;
  x: string;
  linkedin: string;
  youtube: string;
  tiktok: string;
  whatsapp: string;
};

export const siteConfig = {
  // ─── Identity ──────────────────────────────────────────────────────
  name: 'Pupu Flowers',
  shortName: 'Pupu',
  tagline: 'A little bloom. A lot of feeling.',
  description: 'Flowers for meaningful moments in Kigali. Explore bouquets, weddings, celebrations and thoughtful gifts.',
  /** Public base URL (used in emails, manifest, SEO). */
  url:
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '') ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '') ||
    'http://localhost:3000',

  // ─── Logo & icons (paths under /public or absolute URLs) ───────────
  logo: {
    /** Square icon shown next to the name and in the collapsed sidebar. */
    mark: '/brand/pupu-logo.png',
    /** Optional full logo (icon + name baked in). When set, replaces mark + name text. */
    full: '/brand/pupu-logo.png' as string | null,
    /** Absolute URL used in emails; falls back to `url + mark`. */
    emailUrl: '/brand/pupu-logo.png' as string | null,
  },
  icons: {
    favicon: '/brand/pupu-logo.png',
    favicon16: '/brand/pupu-logo.png',
    favicon32: '/brand/pupu-logo.png',
    appleTouch: '/brand/pupu-logo.png',
    icon192: '/brand/pupu-logo.png',
    icon512: '/brand/pupu-logo.png',
  },

  // ─── Theme (hex, must be valid #rrggbb) ────────────────────────────
  colors: {
    primary: '#b81d2a',
    /** Highlights, warnings and destructive actions. */
    accent: '#2f6b3c',
    success: '#2f6b3c',
    /** Browser UI / PWA background. */
    background: '#fcfaf5',
  },
  theme: {
    defaultMode: 'light' as 'light' | 'dark',
    enableSystem: false,
    /** Corner roundness for fields, buttons and cards: '0' square · '0.5rem' subtle · '1rem' very round. */
    radius: '0.5rem',
  },

  // ─── Contact info ──────────────────────────────────────────────────
  contact: {
    email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || '',
    phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || '',
    /** Digits only, international format — used for wa.me links. Empty = hidden. */
    whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '',
    address: process.env.NEXT_PUBLIC_CONTACT_ADDRESS || '',
    businessHours: '',
    responseTime: 'as soon as possible',
  },

  /** Full profile URLs. Empty = icon hidden. */
  social: {
    facebook: '',
    instagram: '',
    x: '',
    linkedin: '',
    youtube: '',
    tiktok: '',
    whatsapp: '',
  } satisfies SocialLinks,

  // ─── Legal ─────────────────────────────────────────────────────────
  legal: {
    companyName: 'Pupu Flowers',
    lastUpdated: '14 December 2026',
  },

  // ─── Email ─────────────────────────────────────────────────────────
  email: {
    /** Display name in the "From" header. Address comes from EMAIL_USER. */
    fromName: 'Pupu Flowers',
    supportTeamName: 'Pupu Flowers',
    footerText: 'Flowers with feeling.',
  },

  // ─── SEO ───────────────────────────────────────────────────────────
  seo: {
    title: 'Pupu Flowers – Flowers with feeling in Kigali',
    keywords: ['flowers Kigali', 'Pupu Flowers', 'Rwanda bouquets'],
  },

  // ─── Locale defaults ───────────────────────────────────────────────
  locale: {
    language: 'en',
    country: 'Rwanda',
    currency: 'RWF',
    phonePlaceholder: '+250',
  },

  /** Prefix for browser storage keys and upload folders — letters, digits, dashes only. */
  storagePrefix: 'pupu-flowers',
} as const;

export type SiteConfig = typeof siteConfig;

export function absoluteUrl(path: string) {
  if (/^https?:\/\//.test(path)) return path;
  return `${siteConfig.url.replace(/\/$/, '')}${path.startsWith('/') ? '' : '/'}${path}`;
}

export function emailLogoUrl() {
  return siteConfig.logo.emailUrl || absoluteUrl(siteConfig.logo.full || siteConfig.logo.mark);
}

const iconMimeTypes: Record<string, string> = {
  ico: 'image/x-icon',
  png: 'image/png',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

export function iconMimeType(src: string) {
  const ext = src.split('?')[0].split('.').pop()?.toLowerCase() || '';
  return iconMimeTypes[ext] || 'image/png';
}

export function whatsappLink() {
  return siteConfig.contact.whatsapp ? `https://wa.me/${siteConfig.contact.whatsapp}` : '';
}
