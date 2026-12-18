# Next.js Starter Template

A professional, production-ready Next.js 15 starter template with auth, dashboard, database, dark mode, and a complete landing page.

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS + shadcn/ui
- **Database**: PostgreSQL + Prisma ORM
- **Auth**: JWT (jsonwebtoken) + bcryptjs
- **Data Fetching**: TanStack React Query
- **Forms**: React Hook Form + Zod
- **Email**: Nodemailer
- **File Uploads**: Cloudinary
- **Notifications**: Sonner

## Getting Started

### 1. Clone and install

```bash
git clone https://github.com/your-username/nextjs-template.git my-app
cd my-app
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Fill in your `.env`:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/myapp
JWT_SECRET=your-secret-key-here
CLOUD_NAME=your-cloudinary-cloud
CLOUDINARY_API_KEY=your-key
CLOUDINARY_API_SECRET=your-secret
EMAIL_USER=your@gmail.com
EMAIL_PASS=your-app-password
NEXT_PUBLIC_API_URL=http://localhost:3000/api
```

### 3. Set up the database

```bash
npx prisma migrate dev --name init
npx prisma db seed
```

Default admin: `admin@example.com` / `Password123!`

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project Structure

```
src/
├── app/                  # Next.js App Router
│   ├── (public)/         # Public pages (login, register, contact)
│   ├── (dashboard)/      # Protected dashboard routes
│   └── api/              # API routes (auth, users, upload, contact, profile)
├── components/
│   ├── ui/               # 40+ shadcn/ui components
│   ├── dashboard/        # Layout, sidebar, header, table, stat card
│   └── landing/          # Navbar, Hero, Features, HowItWorks, CTA, Footer
├── hooks/                # useAuth, useUsers, useIsMobile, useToast
├── lib/                  # api-client, auth-middleware, jwt, email, prisma, utils
├── config/               # constants (ROUTES, ROLES, API_BASE_URL)
└── types/                # TypeScript interfaces
```

## Customization

### Branding
- Update `appName` and `appTagline` props on `DashboardSidebar`
- Update logo in `Navbar` and `Footer` (`src/components/landing/`)
- Change primary color in `tailwind.config.ts`

### Adding nav links to the dashboard sidebar
Pass a `links` prop to `DashboardSidebar`:

```tsx
<DashboardSidebar
  links={[
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Users', href: '/dashboard/users', icon: Users },
  ]}
  collapsed={collapsed}
  onToggleCollapse={setCollapsed}
/>
```

### Roles
Roles are defined in `src/config/constants.ts`. Default: `ADMIN` and `USER`.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run lint` | Run ESLint |
| `npx prisma studio` | Open Prisma Studio |
| `npx prisma migrate dev` | Run migrations |
| `npx prisma db seed` | Seed the database |

## License

MIT
