# Pupu Flowers migration

## Discovery — 14 December 2026

Source: supplied service agreement, pages 1–2. The agreement is reference material, not operational authorization. Public brand confirmed by the user: **Pupu Flowers**. Node.js 22 is the provisional hosting target. Payment provider and PostgreSQL availability remain unknown.

### Architecture and inventories

- Production foundation: Next.js 15 App Router, React 18, TypeScript (currently non-strict), Tailwind 3, Radix/shadcn, React Query, Zod 3. PostgreSQL/Prisma 5, JWT plus database sessions, bcrypt, email OTP/reset, Cloudinary, contact messaging, business/branch/customer/staff administration and dynamic permissions exist.
- Despite the original description, this is a business-management starter, not an implemented commerce backend. Its schema has no products, inventory, orders, payments, bookings, reviews, subscriptions or articles. These require new implementation.
- Design reference: TanStack Start/Router, React 19, Vite, Tailwind 4, Zod 4. Three routes: home, product detail, checkout. Homepage sections are not separate contractual pages. Four sample products use USD demo prices. Cart/delivery/payment are explicitly simulations; no live commerce backend exists.
- Reusable visual work: ivory/sage/petal palette; Cormorant Garamond/DM Sans; opaque navigation; responsive hero, product grid, occasion cards, story section, footer; accessible Radix bag; product zoom, customization and reduced-motion-aware add-to-bag animation; five local WebP assets. Asset licensing/client approval still needs confirmation.
- Reuse production authentication, user administration, Prisma connection, UI primitives, mail and upload facilities. Adapt visual CSS without importing Tailwind 4 directives/global tokens into Tailwind 3. Do not copy the TanStack router, generated route tree, Lovable telemetry, build configuration or duplicate UI library.
- Existing template auth stores bearer tokens in localStorage; a wider cookie migration needs coordinated changes. Existing roles must be checked against the live database. JWT fallback secret and absent idle expiry require correction.

### Exact contractual page migration matrix

| Exact agreement name | Lovable baseline | Next.js baseline | Migration and integration |
|---|---|---|---|
| Home | Full boutique UI | Unrelated landing | Adapt hero/collection/occasions/story; database catalogue |
| Shop | Homepage section only | Missing | Separate searchable/filterable catalogue, products/stock |
| Weddings & Events | Missing | Missing | New service content, booking link; Gusaba/Gukwa |
| Corporate & Subscriptions | Missing | Missing | New service page, subscription enquiries |
| Funeral & Sympathy | Missing | Missing | New respectful service page; Kwibuka/wreaths |
| Booking | Missing | Missing | Calendar requests, persisted records and admin handling |
| Delivery Information | Demo checkout choices | Missing | Configured Kigali zones/charges; tracking link |
| About Us | Story section only | Generic about | Adapt story; client-approved facts needed |
| Gallery & Reviews | Missing | Missing | Floral gallery, persisted moderated reviews |
| Blog | Missing | Missing | Published database articles; no invented business news |
| Contact | Missing | Existing contact/mail | Floral UI, retain contact backend; configured Maps/WhatsApp |

The agreement says **not less than** these 11 pages, **plus shop and policy pages**. Product detail, checkout, order tracking, privacy/terms and relevant delivery/returns policies are supporting routes, not substitutions for the 11. Busy-season pages are also required.

### Feature register

- Occasion coverage: birthdays, Valentine's Day, Mother's Day, International Women's Day, anniversaries, weddings, Gusaba/Gukwa, graduations, new babies, get well, airport/dignitary welcomes, corporate events, Kwibuka, funerals, Easter, Eid, Christmas, New Year; special seasonal pages.
- Commerce: product management, calendar booking, gift messages, WhatsApp (client supplies number), Kigali delivery zones/charges, tracking and updates, MTN MoMo/Airtel Money/card.
- Growth: admin sales reports, roles/permissions, reviews, offers, customer subscriptions, newsletter, Maps, SEO, English/Kinyarwanda.
- User's additional engineering requirements: persistent cart, secure idle-expiring sessions, server validation, atomic stock operations, payment idempotency, backend verification, responsive/accessibility checks, production build and cPanel instructions.
- Contract fallback: WhatsApp/MoMo ordering pending merchant approval; never assume merchant details, payment confirmation or delivery charges. Client supplies products/prices/photos/logo/contacts/zones and pays approved third-party costs.
- Other contractual deliverables: social accounts and 30-day posting programme, designs/videos, enquiry forwarding, training, handover, 3-month defect support, client acceptance and two revision rounds. Social publishing/account creation is outside this requested code migration and is not performed. The contract's publishing clause is not authorization to send messages from this session.
- Delivery date in agreement: 9 January 2027, subject to client delays. Account/domain ownership and approval obligations remain handover requirements, not code features.

### Cleanup and risks

No destructive cleanup before dependency checks. Generic landing components remain referenced by existing public routes; business/staff/branch/role files underpin current administration. They cannot be blindly deleted. TanStack/Vite/React-19/Tailwind-4 dependencies will not be introduced. Existing unused Radix packages can be audited later; shared primitives are retained.

The production directory has no .git repository, so changes cannot be reviewed through git there; keep this report and test evidence. The reference repository is clean and remains unmodified. No database migrations will be applied to an unidentified database. Separate migration deployment from application builds. cPanel Node Setup alone does not establish PostgreSQL, Passenger startup mode, filesystem permissions, proxy routing, email, cron or callback accessibility. Hosting must be tested before claiming deployment readiness.
