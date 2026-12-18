# Setup

Starting a new project from this template means changing three things: the config file, the brand images and the environment variables.

## 1. Brand — `src/config/site.config.ts`

Replace every `YOUR_...` placeholder. That one file controls the name, logo, colors, contact info, social links, SEO, emails and legal pages.

| Section | What to set |
| --- | --- |
| `name`, `shortName`, `tagline`, `description` | Project identity |
| `logo.mark` | Square logo shown next to the name |
| `logo.full` | Optional full logo image; if set, it replaces the mark and name text |
| `icons.*` | Favicon and app icons (SVG, PNG or ICO) |
| `colors` | `primary`, `accent`, `success`, `background` as `#rrggbb`. Light and dark themes are generated from these |
| `theme.radius` | Corner roundness: `'0'` square, `'0.5rem'` subtle, `'1rem'` very round |
| `contact` | Email, phone, address, hours; `whatsapp` is digits only, e.g. `250788000000` |
| `social` | Full profile URLs. Leave a field empty to hide its icon |
| `legal`, `email`, `seo`, `locale` | Company name, email sender and footer, page title and keywords, country and currency |
| `storagePrefix` | Unique short slug, e.g. `my-shop`. Used for browser storage keys and the upload folder |

## 2. Assets — `public/brand/`

Put your logo files here and point the config at them, e.g. `mark: '/brand/logo.svg'`. Then delete `your-logo-here.svg`.

## 3. Environment — `.env`

```bash
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Long random string (`openssl rand -base64 32`) |
| `NEXT_PUBLIC_APP_URL` | Public site URL, used in emails, SEO and the web manifest |
| `NEXT_PUBLIC_API_URL` | Usually `<app url>/api` |
| `EMAIL_USER`, `EMAIL_PASS` | SMTP account (Gmail requires an app password) |
| `CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | File uploads |

## 4. Run

```bash
pnpm install
pnpm prisma migrate deploy
pnpm seed           # admin: admin@gmail.com / Password123!
pnpm dev            # http://localhost:3000
```

Change the seeded admin password before going live.
