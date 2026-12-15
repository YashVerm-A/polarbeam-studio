# SlotWise — Sellable v1 design

Status: **approved** · December 2026 · implementation in progress

## 1. Decision

SlotWise is sold **done-for-you**, with a **dedicated deployment per paying client**.

- `slotwise.polarbeam.dev` is the public sales site and interactive demo. It runs on sample data with mock payments, WhatsApp, and AI. Launch it at **zero monthly cost**: Render free web service + Neon free Postgres + GitHub Actions keepalive/cron.
- Every paying client gets their own **paid** Render web service, Postgres database, cron job, domain, and integration credentials, funded by the setup fee. Their deposits land in their Razorpay account and their messages go from their WhatsApp number.
- We provision and configure the client's tenant, then hand over owner access. No self-serve signup and no shared production tenancy in v1.

This keeps money, messages, and data cleanly separated without building per-tenant credential storage or becoming the payment intermediary.

## 2. What the buyer gets

A one-location appointment business (salon, clinic, gym, tutor, studio) gets:

1. A branded booking page on their domain.
2. Services, staff, working hours, holidays, policies, and FAQs configured.
3. Deposit collection through their Razorpay account (or mock mode during setup).
4. WhatsApp confirmations and reminders from their business number.
5. The owner dashboard: calendar, bookings, customers, messages, analytics, settings.
6. Optional AI assistant on the Growth plan.
7. A short handover call and a written operator guide.

The promise is concrete: **bookings, fewer no-shows, and less front-desk admin — set up for them.**

## 3. Buying journey

```
Landing page / pricing
        │
        ├── "Try the demo" ──────────────► /b/demo-salon (no signup)
        │
        └── "Start setup" ───────────────► /start?plan=growth
                                                │
                                     Setup request form
                                                │
                              stored in DB + email to owner
                                                │
                                   Reply within one business day
                                                │
                                    15-minute scoping call
                                                │
                                  Quote + invoice (setup + month 1)
                                                │
                          Provision dedicated Render stack + tenant
                                                │
                            Configure services, staff, policies, templates
                                                │
                                  Test booking + test payment + test message
                                                │
                                       Handover call + owner login
                                                │
                                      Monthly support + upgrades
```

No checkout on the site. The setup fee and first month are invoiced after the call. This matches how Indian SMBs buy and avoids building subscription billing before there is demand.

## 4. Commercial terms (approved December 2026)

Keep the current published numbers as launch pricing:

| Plan | Monthly | Setup | Includes |
| --- | --- | --- | --- |
| Starter | ₹2,499 | ₹14,999 | One location, booking page, reminders, deposits, dashboard |
| Growth | ₹4,999 | ₹24,999 | Starter + AI assistant, WhatsApp automation, risk scoring, analytics |
| Multi-site | ₹9,999 | ₹49,999 | Up to five locations, consolidated reporting, priority support |

Proposed terms to publish:

- Prices exclude GST.
- Setup fee is payable before configuration starts and is non-refundable once configuration begins.
- Monthly fee is billed in advance; cancel with 30 days' notice.
- WhatsApp/Meta conversation charges and Razorpay transaction fees are passed through at cost (or included up to a stated fair-use allowance).
- One custom domain and one round of content changes are included in setup.
- Support by email/WhatsApp, next business day.

> Margin check: a dedicated Render stack costs roughly **$14/month** before AI and WhatsApp usage. At ₹2,499/month, Starter is viable only if messaging is passed through at cost and support stays light. Confirm final prices before publishing.

## 5. Two deployment roles

### 5.1 Sales + demo (`SITE_MODE=demo`)

- Root `/` is the SlotWise marketing site.
- `/b/demo-salon` and `/b/demo-clinic` are seeded demo tenants.
- Mock payments, WhatsApp, and AI. No real customer data.
- Pricing CTAs go to `/start`.
- Owner login is available for the demo, clearly labelled as demo access.
- Indexable: landing, pricing, legal pages. Demo booking pages get `noindex` to avoid competing with the sales page.

### 5.2 Client (`SITE_MODE=client`)

- Root `/` redirects to `/b/<SINGLE_TENANT_SLUG>`.
- No marketing sections, no demo tenant links, no demo credentials on `/login`.
- Login page is generic: email + password, no prefilled values.
- Only the client's tenant is seeded/created. `SEED_ON_START=false`.
- The client's domain is set in `APP_URL` and `NEXTAUTH_URL`.
- The booking page, confirmation page, and dashboard keep the existing product UI, with the client's brand colour and details.

## 6. Product changes

### 6.1 Sales site

Files: `app/page.tsx`, new `app/start/page.tsx`, `components/sales/setup-request-form.tsx`, `lib/pricing.ts`.

- Extract pricing into `lib/pricing.ts` so the page, form, and quote docs agree.
- Header: primary CTA **Start setup**, secondary **See live demo**, plus **Owner sign in**.
- Hero: primary **Start setup**, secondary **Try the demo**.
- Pricing cards: **Start setup** → `/start?plan=<plan>`; separate text link to the demo.
- Remove "Demo pricing for the portfolio build" and replace with real terms: "GST extra · final scope confirmed on the call."
- Add a four-step "How setup works" section: call → configure → test → go live.
- Add a short FAQ: timeline, what we need from them, deposits, WhatsApp number, cancellation policy, data ownership.
- Footer: real contact links, legal links, remove "mock integrations" wording from customer-facing copy.
- Keep the existing design language. No redesign.

### 6.2 Setup request + lead capture

New model:

```prisma
model Lead {
  id           String   @id @default(cuid())
  name         String
  businessName String
  email        String?
  phone        String
  city         String?
  businessType String?
  locations    Int      @default(1)
  plan         String?
  message      String?
  source       String   @default("website")
  status       String   @default("NEW")
  consentAt    DateTime
  notifiedAt   DateTime?
  createdAt    DateTime @default(now())

  @@index([createdAt])
  @@index([status])
}
```

Flow:

1. `/start` form: name, business name, phone, email (optional), city, business type, locations, plan, message, consent checkbox.
2. `POST /api/leads` validates with Zod, normalizes the phone, applies an IP rate limit (5/hour), and checks a hidden honeypot.
3. Lead is written to Postgres first. The request succeeds even if notification fails.
4. If `BREVO_API_KEY` and `LEAD_NOTIFY_EMAIL` are set, send a plain transactional email to the owner via Brevo. No lead PII in application logs.
5. `pnpm leads:list` prints recent leads for recovery if email fails.

No public lead list and no admin UI in v1. The owner's inbox plus the CLI is enough for done-for-you volume.

### 6.3 Account security and handover

The current app has no way for an owner to change the password we generate. Add:

- `User.sessionVersion Int @default(0)`.
- `POST /api/dashboard/security/password` with current password, new password (min 10), confirmation.
- On change: bcrypt-hash the new password and increment `sessionVersion`.
- `requireOwner()` compares the JWT's `sessionVersion` with the database. A mismatch returns unauthenticated, so every other session is invalidated immediately.
- Settings page gets a **Security** card. After a successful change, the UI signs out and returns to `/login?passwordChanged=1`.
- Login page shows a neutral success message, not demo hints, in client mode.

Also:

- Rate-limit `POST /api/auth/callback/credentials` in middleware (10 attempts / 15 minutes / IP, in-process).
- Keep the generic "email and password did not match" error.
- Add `Cache-Control: no-store` on auth and dashboard responses where appropriate.

### 6.4 Security headers and health

`next.config.mjs` adds:

- `Strict-Transport-Security: max-age=63072000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

No strict CSP in v1: Next.js inline bootstrap scripts and Razorpay Checkout make a safe nonce setup a separate project. Document this as a known gap.

New `GET /api/health`:

- Runs `SELECT 1`.
- Returns `{ ok: true, service: "slotwise", timestamp }` with `Cache-Control: no-store`.
- Returns 503 with no internal details on failure.
- Used as the Render health check, the Docker health check (replacing `/b/demo-salon`, which breaks in client mode), and by the external uptime monitor.

New `GET /api/ping`:

- Returns `{ ok: true }` without touching the database.
- Used by the demo keepalive so Render stays warm without waking Neon compute.

### 6.5 Trust and legal pages

New pages: `/privacy`, `/terms`, `/refund-policy`.

- Plain-language, India-appropriate.
- Identify the seller as **Polarbeam Studio, freelance practice of Yash Verma** (final legal name/address/GSTIN to be supplied before publish).
- Explain: the client business is the data controller for its customers' booking data; Polarbeam is the processor.
- List subprocessors: Render (hosting/DB), Razorpay (payments), Meta (WhatsApp), the selected AI provider, Brevo (transactional email).
- Cover refunds of the platform subscription separately from customer deposits (deposits are between the business and its customer).
- Link the consent checkbox on `/start` to the privacy policy.

Add a `docs/DPA_TEMPLATE.md` for clients who ask for a data-processing agreement.

### 6.6 Client-mode polish

- `lib/site.ts` exposes `siteMode`, `isClientMode`, `singleTenantSlug`, `salesContact`, `siteName`.
- Root metadata uses `SITE_NAME` and `APP_URL`; client pages no longer end every title with "SlotWise" if the client sets their own name.
- Login form accepts a `demoMode` prop; demo buttons, prefill, and "Demo: demo1234" only render in demo mode.
- Replace demo-only copy in the dashboard:
  - Messages: "In mock mode, use Send due now..." instead of "In this demo..."
  - Settings: "The slug is fixed after setup" instead of "fixed for the demo."
- `robots.ts`:
  - Demo: allow `/`, `/start`, legal; disallow `/dashboard`, `/api`, `/login`; demo booking pages `noindex`.
  - Client: allow `/b/<slug>`; disallow `/dashboard`, `/api`, `/login`.
- `sitemap.ts` for the sales site.
- Branded `not-found.tsx` and `error.tsx`.
- Empty states: a client deployment with no tenant shows a clear "This booking page is not configured yet" page instead of a crash.

## 7. Operations

### 7.1 Hosting topology

**Demo + sales stack (free, region Singapore):**

| Resource | Setting |
| --- | --- |
| Web service | Render free Docker service, `slotwise/` context; sleeps after 15 min idle |
| Postgres | Neon free project (permanent, no 30-day expiry), direct connection string, `btree_gist` extension |
| Keepalive | GitHub Actions schedule, `GET /api/ping` every 10 min (does not touch the database) |
| Cron | GitHub Actions schedule, `POST /api/cron/messages` every 30 min with `CRON_SECRET` |
| Migrations | Run from GitHub Actions after deploy, or `MIGRATE_ON_START=true` on the free web service |
| Domain | `slotwise.polarbeam.dev` via Cloudflare DNS-only CNAME |
| Deploys | Render `autoDeployTrigger: checksPass` (only green CI) |

Why not Render's free Postgres: it expires 30 days after creation, which would delete leads. Neon's free plan is permanent (1 GB storage, 100 CU-hours/project, scale-to-zero after 5 minutes). The 10-minute keepalive deliberately hits a DB-free endpoint so the web service stays warm without burning Neon compute.

Free-tier trade-offs, accepted for launch:

- Render free has 750 instance hours/month; one always-warm service is 744 hours in a 31-day month.
- Neon compute wakes on cron or real traffic and suspends after 5 minutes idle. Expected usage is well under 100 CU-hours/month at launch traffic.
- If GitHub Actions is delayed, Render may sleep; the first request then waits for a cold start.
- Render free build/deploy minutes are shared; deploys are slower.

**Client stack (paid, funded from setup fee):**

| Resource | Setting |
| --- | --- |
| Web service | Docker, `slotwise/` context, `0.5c-512mb`, health `/api/health` |
| Postgres | `0.1c-256mb`, 15 GB disk, same region |
| Cron | Render cron every 10 minutes, calls `/api/cron/messages` with `CRON_SECRET` |
| Domain | Client domain (or `<slug>.polarbeam.dev` interim) |
| Migrations | `preDeployCommand: pnpm prisma migrate deploy`; `MIGRATE_ON_START=false` |
| Deploys | `autoDeployTrigger: checksPass` |

Per client: `SITE_MODE=client`, `SINGLE_TENANT_SLUG`, `SEED_ON_START=false`, client domain, and the client's Razorpay/WhatsApp/AI credentials.

### 7.2 Cron and migrations

- `MIGRATE_ON_START` env flag: entrypoint migrates only when true. Docker Compose keeps the current self-migrating behaviour; paid clients use Render pre-deploy.
- Cron route acquires a Postgres advisory lock (`pg_try_advisory_lock`) before dispatching. Overlapping runs return `{ skipped: true }` instead of double-sending.
- Cron is idempotent enough to retry: queued messages are marked before/after send; failed sends stay `FAILED` and are visible in the dashboard.
- Demo cron: `.github/workflows/slotwise-keepalive.yml` handles both `/api/ping` (every 10 min) and `/api/cron/messages` (every 30 min). Requires repository secrets `SLOTWISE_CRON_SECRET` and optionally `SLOTWISE_URL` (defaults to `https://slotwise.polarbeam.dev`).
- Paid client cron: Render cron job runs the Docker image with `node -e "fetch(...)"` (the slim image has Node but no curl).

### 7.3 Backups and restore

- **Demo:** Neon free history window is 6 hours; a nightly `pg_dump` GitHub Actions artifact (7-day retention) covers leads. The primary lead copy is also emailed to the owner.
- **Client:** Render paid Postgres point-in-time recovery. Hobby workspace: 3 days; Pro: 7 days.
- Before each schema migration and before any plan change, take a logical backup.
- Runbook: restore into a new database, verify tenant and booking counts, update `DATABASE_URL`, redeploy, then remove the old database after a quiet period.
- Document the exact `pg_dump` / restore commands in `docs/OPERATIONS.md`.
- Target: **RPO ≤ 24 hours, RTO ≤ 2 hours** for a single-location client.

### 7.4 Monitoring and alerts

- `/api/health` runs a DB check for Render health checks and uptime monitors.
- `/api/ping` is a DB-free liveness endpoint for the 10-minute keepalive.
- GitHub Actions keepalive failures send GitHub's workflow-failure email.
- Render deploy-failure and service-unhealthy email alerts (client stacks).
- External uptime check (UptimeRobot free) on `/api/health` every 5 minutes for client stacks; demo relies on the Actions workflow and a daily deep check.
- Alert to `hello@polarbeam.dev`.
- Weekly manual check: failed messages, pending payments, disk usage, DB connections, error logs.
- Demo-specific: GitHub Actions scheduled workflows are disabled after 60 days without repo activity; any push re-enables, and the workflow includes `workflow_dispatch`.

### 7.5 Secrets

- All secrets stay in Render environment variables. Never in the repo, docs, logs, or chat.
- Per client: `DATABASE_URL`, `NEXTAUTH_SECRET`, `CRON_SECRET`, Razorpay keys/webhook secret, WhatsApp tokens/app secret/verify token, AI key if the client brings their own.
- Generate `NEXTAUTH_SECRET` and `CRON_SECRET` with `openssl rand -base64 32`.
- Rotation: rotate `CRON_SECRET` by updating Render and the cron job together; rotate Razorpay/WhatsApp keys in the provider dashboard, then Render.
- Offboarding: export data, revoke provider keys, suspend the Render service, then delete resources only after the retention window and written confirmation.

### 7.6 Upgrades

- App upgrades: merge to `main`; CI runs typecheck, unit, integration, build; Render deploy only on green checks.
- Stagger client upgrades: demo first, then one pilot client, then the rest.
- Migrations must be backwards-compatible for one deploy (expand/contract) so a rollback does not break data.
- Keep the previous image deployable in Render for instant rollback.

### 7.7 Onboarding and offboarding

New docs:

- `docs/CLIENT_ONBOARDING.md`: signed quote → Render stack → DNS → env vars → migrate → `tenant:create` → configure services/staff/hours/policies/FAQs → Razorpay webhook → WhatsApp templates/webhook → test booking/payment/message → owner password handover → go-live checklist.
- `docs/OPERATIONS.md`: backups, restore, monitoring, incident response, key rotation, upgrade, offboarding.
- `docs/QUOTE_TEMPLATE.md`: scope, exclusions, payment terms, client responsibilities.
- `docs/DPA_TEMPLATE.md`: data processing terms.
- `scripts/verify-deployment.ts`: checks health, booking page, login page has no demo credentials in client mode, security headers, cron auth (401 without secret), and robots/sitemap. Run after every client setup.

## 8. Environment variables (new)

| Variable | Used by | Notes |
| --- | --- | --- |
| `SITE_MODE` | All | `demo` or `client`; default `demo` |
| `SINGLE_TENANT_SLUG` | Client | Required when `SITE_MODE=client` |
| `SITE_NAME` | All | Metadata/branding; defaults to SlotWise |
| `SALES_WHATSAPP` | Demo/sales | Digits only, e.g. `918127679906` |
| `SALES_EMAIL` | Demo/sales | e.g. `hello@polarbeam.dev` |
| `LEAD_NOTIFY_EMAIL` | Demo/sales | Where setup requests are emailed |
| `BREVO_API_KEY` | Demo/sales | Optional; leads are stored even without it |
| `MIGRATE_ON_START` | All | `true` for Docker Compose, `false` on Render |

Existing variables (`DATABASE_URL`, `NEXTAUTH_*`, `CRON_SECRET`, `PAYMENTS_MODE`, `RAZORPAY_*`, `WHATSAPP_*`, `AI_PROVIDER`, `OPENAI_*`, `ANTHROPIC_*`) are unchanged.

## 9. Cost model

**Launch demo/sales: $0/month.**

- Render free web service (750 hours/month).
- Neon free Postgres (1 GB storage, 100 CU-hours/project/month, no expiry).
- GitHub Actions keepalive + cron (free on the public repository).
- Cloudflare DNS record (free).

Free-tier limits are real: no SLA, cold starts if keepalive fails, 100 CU-hours/month, and 6-hour Neon restore history. The nightly logical dump and emailed leads cover lead loss.

**Per paying client deployment (paid):**

- Web `0.5c-512mb`: ~$7/month
- Postgres `0.1c-256mb`: ~$6/month
- Cron: ~$1/month minimum
- **Total: ~$14/month** before domain, AI, and WhatsApp usage.

Client stacks are never deployed on free tiers: the setup fee pays for the first paid stack, and the monthly fee covers hosting, messaging, AI, and support. Setup fees cover onboarding labour.

When the first client signs, optionally move the demo off free tiers to Render paid + Render Postgres (~$14/month) for no cold starts and render-managed backups.

## 10. Out of scope for v1

- Self-serve signup, trials, and card/UPI subscription billing.
- Per-tenant credentials on a shared deployment.
- Admin UI for leads or cross-tenant support access.
- Row-level security, audit logs, SSO, team roles beyond owner/staff.
- Native mobile app, Google Calendar sync, SMS.
- Automated domain provisioning and wildcard TLS.
- Full white-label (custom logo upload, custom email sender, removing all SlotWise references).
- Full off-site encrypted backup chain beyond the demo nightly dump / client Render PITR.
- Strict CSP with nonces.

These are deliberate. They can be added after paying clients reveal which ones matter.

## 11. Acceptance criteria

### Sales site

- A visitor can go from landing page to a submitted setup request in under two minutes on mobile.
- The request is stored in Postgres and emailed to the owner. A failed email does not lose the lead.
- The owner can list recent leads with `pnpm leads:list`.
- Pricing and legal copy are real, not "portfolio demo" placeholders.
- `/privacy`, `/terms`, and `/refund-policy` are reachable from the footer and the consent checkbox.
- Lighthouse mobile: performance ≥ 90, accessibility ≥ 95, best practices ≥ 95, SEO ≥ 95.
- Demo keepalive workflow runs on schedule and fails loudly if the app is unreachable.
- Restore drill succeeds from a nightly logical dump.

### Client deployment

- `/` redirects to `/b/<slug>`; no marketing page or demo links.
- `/login` has no prefilled credentials and no demo-account buttons.
- Owner can sign in, change password, and is signed out of all other sessions.
- A booking can be created, paid (mock or Razorpay test), confirmed, and messaged.
- Dashboard shows only that tenant's data.
- `/api/health` returns 200 and `/api/ping` returns 200 without touching the DB.
- `/api/cron/messages` returns 401 without the secret and 200 with it; overlapping calls are skipped.
- Security headers are present.
- `scripts/verify-deployment.ts` passes against the deployed URL.
- Restore drill succeeds from a Render backup into a scratch database.

### Engineering

- `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, and `pnpm build` are green.
- New unit tests cover lead validation and password validation.
- New integration tests cover lead creation, duplicate/rate-limit behaviour, and session-version invalidation.
- No secrets in git, logs, build output, or docs.

## 12. Rollout

1. **Design approved** (December 2026): prices, contact, legal wording, dedicated client model, Brevo lead emails, and free launch hosting.
2. Build the sales site, lead capture, client mode, security changes, health/ping/cron lock, legal pages, keepalive workflow, and docs with tests.
3. Deploy the free demo stack: Neon free Postgres → Render free web service → Cloudflare CNAME for `slotwise.polarbeam.dev` → GitHub Actions secrets → migrations + demo seed → smoke tests. Zero spend.
4. First paying client: provision a paid Render stack from the setup fee and run the onboarding checklist. Rehearse locally before the first real client.
5. Handover, then iterate from real usage. Revisit paid demo hosting and self-serve billing only after revenue.

## 13. Decisions

Resolved (December 2026):

| Decision | Resolution |
| --- | --- |
| Sales model | Done-for-you |
| Tenancy | Dedicated deployment per paying client |
| Launch pricing | ₹2,499 / ₹4,999 / ₹9,999 monthly + setup fees; GST extra; WhatsApp/Razorpay fees passed through at cost |
| Sales contact | `hello@polarbeam.dev`, `+91 81276 79906` |
| Legal wording | Polarbeam Studio, freelance practice of Yash Verma, India; add registered address/GSTIN when supplied |
| Demo domain | `slotwise.polarbeam.dev` |
| Demo hosting | Free Render web + Neon free Postgres + GitHub Actions keepalive/cron for now |
| Client hosting | Paid Render stack funded from setup/monthly fees |
| Lead notification | Brevo email to `hello@polarbeam.dev`; DB is source of truth |
| Staging client | Rehearse locally for the first client; add a paid staging stack only if needed |

Before publishing, the owner still needs to supply:

- Registered legal name/address and GSTIN, if different from the wording above.
- Brevo API key (or add it directly to Render).
- Render, Neon, and Cloudflare access when we deploy.
