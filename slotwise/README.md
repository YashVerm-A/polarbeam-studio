# SlotWise

**Appointments, payments and an AI front desk for Indian service businesses.**

SlotWise is a multi-tenant booking platform for salons, clinics, gyms, tutors and studios. Customers book from a branded page or a Hinglish-speaking AI assistant. Owners get a live calendar, customer history, no-show risk, UPI deposits and revenue analytics — without stitching together five tools.

It is sold **done-for-you**: `slotwise.polarbeam.dev` is the sales site and live demo, and each paying client gets a **dedicated deployment** (own Render web service, Postgres, cron, domain, and Razorpay/AI credentials) provisioned from the setup fee. See [`docs/SELLABLE_V1.md`](docs/SELLABLE_V1.md).

Everything runs in **mock mode with zero API keys**, so the full product can be demoed offline. Razorpay and real LLM providers are implemented and switch on with environment variables.

---

## Launch pricing

| Plan | Monthly | Setup | Includes |
| --- | --- | --- | --- |
| Starter | ₹1,499 | ₹4,999 | One location, booking page, deposits, owner dashboard, customer records |
| Growth | ₹2,999 | ₹9,999 | Everything in Starter plus AI assistant, risk scoring, and analytics |
| Multi-site | ₹4,999 | ₹19,999 | Up to five locations, consolidated reporting, priority support, and custom policies |

Prices exclude GST. Razorpay payment fees are passed through at cost. Final scope is confirmed on the setup call. The source of truth is [`lib/pricing.ts`](lib/pricing.ts).

---

## What is inside

| Area | Capabilities |
| --- | --- |
| Public booking | Branded page at `/b/[slug]`, service → staff/any → date → time → contact → deposit/full payment → receipt, confirmation page and `.ics` download |
| Slot engine | Working hours, service duration, before/after buffers, staff holidays, business holidays, lead time, existing bookings, 15-minute payment holds |
| Concurrency | Postgres exclusion constraint plus serializable transactions and retry — two customers cannot take the same slot, even in a race |
| Owner dashboard | Today, bookings with filters, customer profiles, services and pricing, team and weekly hours, time off, analytics, settings |
| AI assistant | Web chat, tool calling for live availability, create/reschedule/cancel, FAQs, human handoff; English, Hindi and Hinglish |
| Risk engine | Transparent weighted score with Low/Medium/High badges; high-risk bookings get a minimum 20% deposit |
| Payments | Mock UPI/Razorpay checkout for demos, real Razorpay orders, signature verification, webhook reconciliation and policy-based refunds |
| Maintenance | Scheduled `/api/cron/maintenance` expires unpaid payment holds after 15 minutes; advisory lock skips overlapping runs |
| Analytics | Revenue, bookings per day, top services, repeat-customer rate, no-show rate and peak hours (Recharts) |
| Tenancy | Every query is scoped by `tenantId`; route handlers derive the tenant only from the session; tests prove cross-tenant isolation |

---

## Demo (local)

Start the stack, then open:

- Public salon page — <http://localhost:3100/b/demo-salon>
- Public clinic page — <http://localhost:3100/b/demo-clinic>
- Owner login — <http://localhost:3100/login>

| Business | Owner email | Password |
| --- | --- | --- |
| Glow & Co. salon | `owner@demo-salon.test` | `demo1234` |
| Twine Health clinic | `owner@demo-clinic.test` | `demo1234` |

The seed creates six weeks of realistic appointments around today, payments and customers. Search **Yash Thakkar** in Bookings to see a High-risk badge, and look for **Sana Qureshi** at the clinic for a second one.

---

## Five-command setup

Requires Docker Desktop. No Node, database or API keys needed.

```bash
cd demo-lab/slotwise
cp .env.example .env
docker compose up --build
open http://localhost:3100/b/demo-salon
open http://localhost:3100/login
```

On first boot the container waits for Postgres, applies Prisma migrations, seeds both demo businesses and starts Next.js. Later boots reuse the volume and skip seeding.

To use a different host port:

```bash
APP_PORT=3200 APP_URL=http://localhost:3200 docker compose up --build
```

The database is exposed on `localhost:5434` by default (`DB_PORT` changes it). Override `NEXTAUTH_SECRET`, `CRON_SECRET` and `SEED_ON_START` with environment variables or a local `.env`; see [`.env.example`](.env.example).

> `docker compose up` is intended for demos and small deployments. The image includes the Prisma CLI and `tsx` so it can migrate and seed itself. For a hardened production deployment, run migrations as a separate job and build a slimmer runtime image.

### Hosted demo + sales site (free launch)

The repository root has a [`render.yaml`](../render.yaml) blueprint for a **free** Render web service. The database is a free **Neon Postgres** project because Render's free Postgres expires after 30 days. Keepalive, maintenance cron, and the nightly encrypted backup run from GitHub Actions.

| Resource | Setting |
| --- | --- |
| Domain | `https://slotwise.polarbeam.dev` (Cloudflare DNS-only CNAME to Render) |
| Web | Render free Docker service (`slotwise/`), health `/api/health`, Singapore |
| Database | Neon free Postgres, direct connection string in `DATABASE_URL` |
| Keepalive | `.github/workflows/slotwise-keepalive.yml`: `/api/ping` every 10 min (DB-free), `/api/cron/maintenance` every 30 min |
| Backup | `.github/workflows/slotwise-backup.yml`: nightly encrypted `pg_dump` artifact, 7-day retention |

GitHub Actions [`slotwise-ci.yml`](../.github/workflows/slotwise-ci.yml) runs typecheck, unit, integration, build, and Playwright against a Postgres service on every push/PR touching `slotwise/`.

Setup steps, secrets, Neon limits, and the restore drill are in [`docs/OPERATIONS.md`](docs/OPERATIONS.md). In short:

1. Create a Neon free project (Singapore) and copy the direct connection string.
2. Render → **New → Blueprint** → choose the repository; fill `DATABASE_URL` and optional `BREVO_API_KEY`. Render generates `NEXTAUTH_SECRET` and `CRON_SECRET`.
3. Add the domain in Render and create the Cloudflare CNAME (DNS-only).
4. Add GitHub secrets `SLOTWISE_CRON_SECRET`, `SLOTWISE_DATABASE_URL`, `SLOTWISE_BACKUP_PASSPHRASE`.
5. Run `pnpm verify:deployment -- --url https://slotwise.polarbeam.dev --mode demo` from `slotwise/`.

Free-tier caveats: Render sleeps after 15 minutes idle (the keepalive prevents this unless Actions is delayed); Neon has 1 GB storage and 100 CU-hours/month with 6-hour restore history; monthly logical dumps cover lead recovery. Paying clients are never deployed on free tiers — see [`docs/CLIENT_ONBOARDING.md`](docs/CLIENT_ONBOARDING.md).

### Deployment mode

- `SITE_MODE=demo` (default) — SlotWise sales page at `/`, pricing CTAs to `/start`, setup-request form, live demo tenants, owner login with demo credentials.
- `SITE_MODE=client` — single-tenant deployment. `/` redirects to `/b/<SINGLE_TENANT_SLUG>`, `/start` returns 404, login has no demo hints or prefilled credentials, and demo seeding is disabled.

`POST /api/leads` validates setup requests, stores them in Postgres first, then emails the owner through Brevo if configured. List recent leads with `pnpm leads:list`.

---

## Local development

```bash
pnpm install
docker compose up db -d          # Postgres on localhost:5434
cp .env.example .env
pnpm db:setup                    # migrate + seed
pnpm dev
```

Open <http://localhost:3100>. Useful commands:

```bash
pnpm typecheck
pnpm test                        # 39 unit tests
pnpm test:integration            # 35 database/integration tests
pnpm test:e2e                    # 5 Playwright journeys
pnpm db:seed                     # rebuild only the two demo tenants
pnpm tenant:create -- --name "New Client" --slug new-client \
  --email owner@newclient.in --phone +919812345678
pnpm leads:list                   # setup requests (newest first)
pnpm verify:deployment -- --url https://slotwise.polarbeam.dev --mode demo
```

`pnpm test:e2e` starts its own dev server on port `3100` unless one is already running. Both integration and E2E tests need the database from `docker compose up db -d`.

---

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    Public["Public booking page"]
    Chat["Web chat"]
    Owner["Owner dashboard"]
  end

  subgraph Next["Next.js App Router"]
    Routes["Thin route handlers<br/>Zod · rate limiting · signatures"]
    Booking["lib/booking<br/>slots · availability · transactions"]
    AI["lib/ai<br/>tools · mock + real providers"]
    Jobs["lib/jobs<br/>hold expiry"]
    Risk["lib/risk<br/>transparent scorer"]
    Pay["lib/payments<br/>mock · Razorpay · refunds"]
  end

  subgraph Data
    PG[("PostgreSQL 16<br/>tenant-scoped tables<br/>exclusion constraint")]
  end

  subgraph External["External services (env-gated)"]
    RZ["Razorpay / UPI"]
    LLM["OpenAI-compatible / Anthropic"]
  end

  Cron["Cron<br/>/api/cron/maintenance"] --> Jobs

  Public --> Routes
  Chat --> Routes
  Owner --> Routes
  Routes --> Booking
  Routes --> AI
  Routes --> Jobs
  Routes --> Pay
  Booking --> Risk
  Booking --> PG
  AI --> Booking
  AI --> PG
  Jobs --> PG
  Pay --> RZ
  AI --> LLM
```

The app is deliberately layered:

- **Route handlers** validate input, rate limit public endpoints, authenticate owners and translate errors. No business rules live there.
- **`lib/booking`** owns slot generation and the booking state machine.
- **`lib/ai`** owns the tool schema shared by the mock state machine and real providers.
- **`lib/payments`** and **`lib/risk`** are independent and replaceable.
- **`lib/repositories`** is the only place that reads/writes tenant data, with `tenantId` required in every owner-facing query.

Key directories:

```text
app/
  api/                 public, dashboard, auth, cron and webhook routes
  b/[slug]/            public booking page and receipt
  dashboard/           owner-facing pages
components/            UI, booking wizard, chat widget, charts
lib/
  booking/             slots, availability, create/cancel/reschedule
  ai/                  tools, deterministic mock, OpenAI/Anthropic adapters
  payments/            mock checkout, Razorpay, refund policy
  jobs/                hold expiry and advisory cron lock
  risk/                rule engine and thresholds
prisma/                schema, migrations, deterministic seed
tests/                 unit, integration and Playwright E2E
```

---

## Booking engine

A slot is valid only when **all** of these are true:

1. The staff member works that weekday and the time fits inside a working window.
2. The service duration **plus before/after buffers** fits inside the window.
3. The staff member is not on holiday and the business is not closed.
4. The start time is at least 60 minutes away.
5. The padded block (`start - bufferBefore` → `end + bufferAfter`) does not overlap a confirmed, completed or active pending-payment booking.
6. The requested start time is one of the generated slots — clients cannot invent an off-grid time.

Unpaid bookings hold the slot for 15 minutes. The maintenance cron route expires them. A Postgres exclusion constraint is the final arbiter:

```sql
EXCLUDE USING gist (
  "staffId" WITH =,
  tstzrange("blockStart", "blockEnd", '[)') WITH &&
) WHERE ("status" IN ('CONFIRMED', 'PENDING_PAYMENT', 'COMPLETED'))
```

Create and reschedule run in a serializable transaction with bounded retry. Constraint violation `23P01` is translated to `409 That slot was just booked`. Tests cover both the service-level race and a direct insert that bypasses the service layer.

All times are stored as UTC and generated/rendered in the tenant's timezone (`Asia/Kolkata` by default). The seed and tests check the midnight boundary explicitly.

---

## No-show risk

`lib/risk/score.ts` is a small, explainable rule engine. It returns a score, level and human-readable reasons. The interface can be replaced by a trained model later.

| Signal | Points |
| --- | --- |
| Prior no-show ratio | up to +40 |
| First visit | +14 |
| Booking under 12 hours away | +12 |
| Booking under 24 hours away | +6 |
| Booking more than 14 days ahead | +8 |
| Monday slot | +6 |
| Friday slot | +4 |
| Before 10am | +5 |
| 6pm or later | +7 |
| 3+ completed visits | −8 |
| Prior cancellations | up to +6 |

- **High** ≥ 45
- **Medium** 25–44
- **Low** < 25

High-risk bookings always request at least a **20% deposit**, even if the business normally takes none. The score is calculated *before* payment; a deposit is a mitigation, not evidence that the customer showed up.

---

## AI assistant

The assistant is available in the public page chat widget. It never invents prices or slots: every factual answer comes from tenant data or a tool result. If a provider fails, it says so and links to the booking page rather than guessing.

Tools exposed to both the deterministic mock and real providers:

| Tool | Purpose |
| --- | --- |
| `business_facts` | Services, prices, staff, hours, address, FAQs, policy |
| `check_availability` | Live slots for a service and date |
| `next_available_dates` | Recovery when the requested day is full |
| `create_booking` | Creates a pending/confirmed booking with risk scoring |
| `list_upcoming_bookings` | Finds a customer's bookings for cancel/reschedule |
| `cancel_booking` | Applies the tenant cancellation/refund policy |
| `reschedule_booking` | Re-checks availability and moves the slot |

`AI_PROVIDER=mock` uses a deterministic English/Hindi/Hinglish state machine. `openai` and `anthropic` use the same tools through their APIs. The mock mode is what powers the zero-key demo, and it is also used by the automated booking tests.

Examples that work in the demo:

- `Hi, kal shaam haircut available hai?`
- `Mujhe facial book karna hai`
- `Cancel my appointment`
- `Parking hai?`
- `Talk to a human`

Human handoff marks the AI session as handed off and stops automated attempts until the customer types `MENU`.

---

## Maintenance cron

Unpaid bookings hold their slot for 15 minutes. `lib/jobs/holds.ts` expires stale `PENDING_PAYMENT` rows and releases the slot. `GET` or `POST /api/cron/maintenance` runs the expiry with a Postgres advisory lock so overlapping runs skip instead of racing.

Cron locally:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" \
  "http://localhost:3100/api/cron/maintenance"
```

The GitHub Actions keepalive workflow calls this route every 30 minutes for the hosted demo.

---

## Payments and refunds

`PAYMENTS_MODE=mock` (default) gives a realistic UPI/Razorpay-looking checkout without a merchant account. The public flow shows the exact deposit, captures the payment, marks the booking confirmed and shows the confirmation page with a receipt and calendar file.

Live mode uses Razorpay Orders:

1. The server creates an order with `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`.
2. Checkout returns `razorpay_order_id`, `razorpay_payment_id` and `razorpay_signature`.
3. The server verifies the HMAC before capturing.
4. `/api/payments/razorpay/webhook` verifies `X-Razorpay-Signature` with `RAZORPAY_WEBHOOK_SECRET` and deduplicates events.

Refunds follow the **tenant's** policy (`cancellationWindowHours` + `refundPolicy`). Cancelling inside the window refunds the captured amount through Razorpay (or the mock provider); cancelling late records the cancellation without a refund. The policy is also used by the AI assistant when a customer asks to cancel.

---

## Multi-tenancy and security

- Every owner-facing query takes `tenantId`; there is no unscoped `findMany` in the repository layer.
- Dashboard routes call `requireOwner()` and use only `session.user.tenantId`.
- Password changes are bcrypt-hashed and increment `User.sessionVersion`; `requireOwner()` rejects tokens with a stale version, signing out every other session immediately.
- Login attempts are rate-limited in middleware; `POST /api/leads` is rate-limited and honeypot-protected.
- Security headers (HSTS, nosniff, frame deny, referrer policy, permissions policy) are set in `next.config.mjs`; `x-powered-by` is disabled.
- `/api/health` checks the database; `/api/ping` is a DB-free liveness endpoint for the Render keepalive.
- `/api/cron/maintenance` requires `CRON_SECRET` and takes a Postgres advisory lock so overlapping runs skip.
- Public availability/booking endpoints accept a business slug plus IDs, and the service layer re-checks that the service and staff belong to that tenant.
- Public endpoints use an in-process sliding-window rate limiter.
- Webhooks verify signatures and deduplicate provider event ids.
- Passwords are bcrypt-hashed; sessions are JWT cookies with a 7-day lifetime.
- All API input is validated with Zod. Route handlers are thin.
- The database exclusion constraint protects against races that application checks cannot.

**Not in v1:** Row-Level Security, self-serve signup, team roles beyond owner/staff, audit logs, and a distributed rate limiter. The repository boundary is the isolation mechanism today. See [Production notes](#production-notes).

Tests prove:

- Cross-tenant service/staff IDs are rejected with `404`.
- Tenant A's bookings never appear in Tenant B's lists.
- A cross-tenant AI session id is ignored.
- Two simultaneous bookings for one slot produce exactly one booking.
- A direct database insert that overlaps is rejected by Postgres.

---

## Analytics

The dashboard analytics page uses Recharts and tenant-scoped aggregates:

- Captured revenue and average booking value.
- Bookings per day for the selected window.
- Top services by bookings and revenue.
- Repeat-customer rate.
- No-show rate.
- Peak hours and busiest days.

The data is computed from real bookings and payments — not hard-coded demo numbers. The seed simply creates realistic source data.

---

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | — | Postgres connection string |
| `NEXTAUTH_URL` | `http://localhost:3100` | Public origin used by Auth.js |
| `NEXTAUTH_SECRET` | — | JWT/session signing secret |
| `APP_URL` | `http://localhost:3100` | Links in ICS, confirmations and AI replies |
| `CRON_SECRET` | — | Bearer token for `/api/cron/maintenance` |
| `PAYMENTS_MODE` | `mock` | `mock` or `live` |
| `RAZORPAY_KEY_ID` | — | Razorpay key id |
| `RAZORPAY_KEY_SECRET` | — | Razorpay key secret |
| `RAZORPAY_WEBHOOK_SECRET` | — | Webhook HMAC secret |
| `AI_PROVIDER` | `mock` | `mock`, `openai`, `anthropic` |
| `AI_MODEL` | provider default | Optional model override |
| `OPENAI_API_KEY` | — | OpenAI-compatible key |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Compatible endpoint (e.g. local vLLM) |
| `ANTHROPIC_API_KEY` | — | Anthropic key |
| `ANTHROPIC_MODEL` | `claude-sonnet-4-5` | Anthropic model |
| `SEED_ON_START` | `true` (demo) | Seed an empty database with demo tenants; defaults to `false` when `SITE_MODE=client` |
| `MIGRATE_ON_START` | `true` | Docker entrypoint runs `prisma migrate deploy`; set `false` when the platform runs migrations |
| `SITE_MODE` | `demo` | `demo` (sales site + demos) or `client` (single tenant) |
| `SINGLE_TENANT_SLUG` | — | Required when `SITE_MODE=client`; `/` redirects to `/b/<slug>` |
| `SITE_NAME` | `SlotWise` | Brand name in metadata and client-mode UI |
| `SALES_PHONE` | `918127679906` | Public sales phone number (digits only) |
| `SALES_EMAIL` | `hello@polarbeam.dev` | Public sales email and login help address |
| `LEAD_NOTIFY_EMAIL` | — | Where setup requests are emailed (e.g. `hello@polarbeam.dev`) |
| `LEAD_FROM_EMAIL` | `hello@polarbeam.dev` | Verified Brevo sender for lead notifications |
| `BREVO_API_KEY` | — | Optional Brevo transactional key; leads are stored even without it |

Secrets are never required for the demo. `.env` and `.env.local` are git-ignored.

---

## Going live with Razorpay

1. Complete Razorpay KYC and enable UPI/cards for the account.
2. Create API keys in **Dashboard → Account & Settings → API Keys**.
3. Set `PAYMENTS_MODE=live`, `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
4. Add a webhook pointing to `https://your-domain/api/payments/razorpay/webhook`.
5. Subscribe to `payment.captured`, `payment.failed` and `refund.processed`; set the signing secret as `RAZORPAY_WEBHOOK_SECRET`.
6. Put the domain behind HTTPS and set `NEXTAUTH_URL` / `APP_URL` to the public origin.
7. Run one real ₹1 test booking, confirm the payment is recorded, then refund it from the Razorpay dashboard.
8. Keep the webhook endpoint public but rate-limited at your edge; the app verifies every signature.

Card data never touches SlotWise. Checkout is hosted by Razorpay.

## Going live with a real LLM

Set `AI_PROVIDER=openai` (or `anthropic`) and the matching key. The provider receives only tenant facts plus tool results; it must call a tool to see availability or create a booking. If the provider errors or is not configured, the assistant returns an honest fallback link instead of hallucinating. Keep `AI_PROVIDER=mock` for deterministic demos and tests.

---

## Onboard a client

Each paying client gets a **dedicated paid Render deployment** (web service, Postgres, cron, domain) with `SITE_MODE=client`. Follow the full checklist in [`docs/CLIENT_ONBOARDING.md`](docs/CLIENT_ONBOARDING.md); use [`docs/QUOTE_TEMPLATE.md`](docs/QUOTE_TEMPLATE.md) and [`docs/DPA_TEMPLATE.md`](docs/DPA_TEMPLATE.md) for paperwork.

Once the client database exists, create its tenant and owner login:

```bash
DATABASE_URL="<client-database-url>" pnpm tenant:create -- \
  --name "Indiranagar Skin Clinic" \
  --slug indiranagar-skin \
  --email owner@indiranagarskin.in \
  --phone +919812345678 \
  --city Bengaluru
```

The command prints the booking URL, owner email and a generated password. Then, signed in as that owner:

1. **Settings** — address, phone, brand colour, deposit %, cancellation window, refund policy, FAQs (5 min).
2. **Services** — add treatments with duration, buffers and price (2 min).
3. **Team & hours** — add staff, assign services and weekly hours (2 min).
4. **Time off** — add upcoming holidays.
5. **Settings → Security** — change the temporary password; all other sessions are signed out.
6. Open `/b/<slug>` on a phone, make a test booking, pay the deposit (mock or Razorpay test), and confirm it appears on Today with a risk badge.
7. Run `pnpm verify:deployment -- --url https://<domain> --mode client --slug <slug>` and share the booking link.

No code changes are needed per client, but every paying client gets isolated infrastructure and credentials. Never run `pnpm db:seed` on a client database (the seed refuses when `SITE_MODE=client`).

---

## Assumptions

The brief asked for sensible defaults rather than questions. These are deliberate:

- **Market:** Indian service businesses, INR pricing, `Asia/Kolkata` default timezone, English/Hindi/Hinglish assistant. A tenant may change its timezone, but a business has one timezone.
- **Auth:** email + password via Auth.js credentials, JWT sessions, one owner account per tenant in v1. New tenants are provisioned with `pnpm tenant:create`; there is no public signup.
- **Payments:** deposits are a percentage of service price; the tenant default can be overridden per service. High risk forces at least 20%. Pending payments hold a slot for 15 minutes.
- **Cancellations:** the tenant policy (`cancellationWindowHours` + free-text `refundPolicy`) is authoritative. Refunds apply to captured money only; no payment means no refund.
- **Holds:** a single scheduled maintenance endpoint expires unpaid holds; production can call it from any scheduler.
- **Risk:** rule-based and explainable in v1. The interface returns score/level/reasons so a model can replace it.
- **AI:** mock mode is a deterministic state machine, not a canned script; it uses the same tools and tenant facts as real providers. Real providers are optional.
- **Rate limiting:** in-process sliding window, suitable for a single instance. Replace with Redis/Upstash for horizontal scaling.
- **Tenant isolation:** enforced in the repository/service layer and tested; Postgres RLS is a production hardening step, not a v1 dependency.
- **Styling:** Tailwind + shadcn-style primitives, local Fraunces/Manrope fonts so builds work offline.
- **Seed data:** deterministic and idempotent; re-running `pnpm db:seed` deletes and rebuilds only `demo-salon` and `demo-clinic`. It refuses to run when `SITE_MODE=client`. Never run it against production data.
- **Sales and clients:** done-for-you, dedicated deployment per paying client, one tenant per client deployment in v1. No self-serve signup or subscription billing.

---

## Production notes

See [`docs/OPERATIONS.md`](docs/OPERATIONS.md) for backups/restore, monitoring, key rotation, incident response, upgrades, and offboarding. Known v1 gaps:

- No strict CSP yet (Next.js inline bootstrap scripts and Razorpay Checkout need nonce work).
- In-process rate limiting is per instance; fine for a single Render instance.
- No admin UI for leads (CLI + email).
- No automated off-site backup chain beyond the demo nightly encrypted dump and client Render PITR.
- No RLS, audit logs, or team roles beyond owner/staff.

Planned after paying-client feedback:

- Replace the in-process rate limiter with Redis or an edge limiter.
- Add PostgreSQL RLS policies or a dedicated schema-per-tenant strategy for defence in depth.
- Run migrations as a separate deploy job; use a slim standalone runtime image.
- Add structured logs, traces, error reporting and alerting for failed webhooks.
- Enable database backups and point-in-time recovery; test restores.
- Add audit logs for staff changes, refunds and settings edits.
- Review DPDP Act obligations, consent language and data-retention policy with the client.
- Add per-tenant usage limits and billing if this becomes self-serve SaaS.

---

## Credits

Built as the seventh project in the Polarbeam Studio portfolio. Every external integration has a mock path so the product can be reviewed end-to-end without credentials.

- Next.js 14 App Router, TypeScript, Tailwind
- PostgreSQL 16, Prisma 6
- Auth.js / NextAuth
- Razorpay
- OpenAI-compatible and Anthropic providers
- Recharts, date-fns-tz, Zod, Vitest, Playwright
