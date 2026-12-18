# Deployment and handover

Target: Node.js 22, Next.js 15, PostgreSQL/Prisma. Actual client cPanel access has not been supplied or tested.

## Build and database changes

1. Back up the existing database. Review `prisma/migrations/202612140001_flowers_commerce/migration.sql` before applying it. Existing business/auth tables are retained; commerce tables and relationships are additive.
2. Configure the environment from `.env.example`. Set a random JWT_SECRET of at least 32 characters, the PostgreSQL connection URL and the real public HTTPS application URL. Do not use the old default seed admin password.
3. Install from the committed lockfile: `pnpm install --frozen-lockfile`. This workspace originally disables dependency lifecycle scripts; `pnpm exec prisma generate` explicitly generates the engine/client. Generate on the target OS rather than uploading Windows node_modules to Linux.
4. Apply reviewed migrations with `pnpm migrate:prod`. **Builds no longer apply migrations automatically.**
5. Run `pnpm build`, then `pnpm start` for a conventional Node server. Do not use static export: authentication, database APIs and orders require a running server.
6. If the host uses Passenger, configure `server.cjs` as the startup file and production mode. `pnpm start:cpanel` provides the same custom-server entry. The package is ESM, so this entry uses `.cjs` for CommonJS. Do not rename it to `.js` without adapting the module format. Verify the host accepts a custom startup file and its port handling. Prefer `next start` where the host supports it.
7. Upload `.next`, `public`, server/config/package files and `src/templates` (email templates are read from disk), with target-platform dependencies. Keep credentials outside public directories; allow Next's cache writes. Configure HTTPS and test proxy headers and callback routing.

Next.js documents full feature support for Node server deployment: https://nextjs.org/docs/15/app/getting-started/deploying . cPanel documents Passenger's default `app.js` and custom startup configuration: https://docs.cpanel.net/knowledge-base/web-services/how-to-install-a-node.js-application/ . These documents establish the supported approach, not proof that the client's particular hosting plan works.

## Required configuration and activation

- Confirm PostgreSQL is available to the cPanel application. Node Setup does not imply database availability. Do not substitute a database without an agreed migration plan.
- `DATABASE_URL`, `JWT_SECRET`, `SESSION_IDLE_MINUTES` (30 default), `NEXT_PUBLIC_APP_URL`; use relative `/api` by omitting `NEXT_PUBLIC_API_URL` unless a separate origin is deliberately configured.
- Existing email adapter uses Gmail-compatible `EMAIL_USER`/`EMAIL_PASS`. Confirm service access and delivery; contact submissions remain saved if email notification fails. Cloudinary variables are needed for the preserved upload workflow.
- Set public contact email/phone/address, digits-only WhatsApp number, and a Google Maps embed URL for the approved business location. No address, phone or merchant account is inferred from the developer's contract contact details.
- Create real products with approved names/translations, images, RWF prices, stock and occasions in `/flower-admin`. The four reference arrangements remain non-purchasable inspiration when no active catalogue is available. Confirm image rights.
- Configure Kigali delivery zones and charges. Obtain approved cancellation/refund/substitution/privacy terms and actual business copy before opening orders. The current policy routes describe application behaviour and are not a completed client-approved legal policy.
- Enable `MANUAL_ORDERING_ENABLED=true` only after the business is prepared to handle unpaid requests, confirm delivery/payment directly and cancel stale requests to release reserved stock. Stock is reserved on request acceptance and restored once on cancellation; manual confirmation does not set payment status to paid.
- MTN MoMo, Airtel Money and card integration remains blocked by provider selection and merchant access. The payment endpoint returns 503 and has no path that accepts a browser's claim of payment. Implement signed callback validation, provider-side amount/currency/reference verification, unique event/transaction records, pending/failure/retry/expiry and reconciliation before activation. Do not treat the status enum as a payment integration.
- Customer subscription preferences and newsletter opt-in/out are stored. Recurring billing and newsletter campaign delivery are not implemented. Offers are published informational content, not coupon calculations.
- Booking dates are requests, not a guaranteed capacity calendar. Agree staff capacity, blackout dates and confirmation rules before implementing automatic availability.
- Customer order updates appear in the authenticated tracking timeline. Automated order email/SMS delivery is not yet implemented.
- Review Kinyarwanda with the client. Core service/form copy is bilingual; inherited auth/admin content and remaining homepage text require translation completion/review.

## Verification before handover

Check all eleven contractual pages, `/api/health` (`200` with `db: "ok"`), `/robots.txt`, `/sitemap.xml`, mobile/tablet/desktop navigation, actual account verification/reset email, authorization after role changes, 30-minute idle expiry, PostgreSQL cart persistence & login merge, Rwanda District/Sector checkout, promo code validation, simultaneous orders, duplicate requests, failed order rollback, cancellations, booking moderation, gallery/content publication, Maps/WhatsApp links, SSE live stock/order updates (and 30s polling fallback under Passenger), and production restart. Execute payment sandbox tests (`PAYMENT_PROVIDER=xentripay` + webhook signature verification) once merchant credentials are configured. Confirm database backups, logging and operational handling of unconfirmed stock reservations.

### Schema Additions (Phases 2–6)
Before launching in production, apply all Prisma schema additions (`pnpm db:push` or reviewed migration):
- `flower_carts`, `flower_cart_items` (PostgreSQL persistent cart & draft autosave)
- `flower_promotions` + `FlowerProduct.madeToOrder` + `FlowerOrder.promoCode` / `discountAmount`
- `flower_payments`, `flower_payment_webhook_events` (provider-agnostic payment & webhook idempotency)
- `flower_gallery_items` + `FlowerBooking.timeSlot` + `FlowerSubscription.planName` / `frequency`

Client acceptance, two revision rounds, training, account ownership, social-media work, code/content handover and three months of defect support remain contractual delivery activities. This code change neither publishes the site nor creates/sends social posts.
