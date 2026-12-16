# SlotWise — Build Plan

SlotWise is a multi-tenant, AI-assisted booking platform for appointment
businesses in India: salons, clinics, gyms, tutors, and studios. It is also
demo 07 in the Polarbeam Studio portfolio.

The product has two faces:

- A **public booking page** at `/b/[slug]` with tenant branding, live slots,
  deposits via UPI/Razorpay, and an AI chat assistant.
- An **owner dashboard** with today's schedule, bookings, customers, services,
  staff, hours, holidays, risk badges, analytics, and settings.

Everything runs with **zero API keys**. Payments and AI default to mock mode;
real adapters exist behind environment flags. Each paying client is deployed
done-for-you on their own paid stack with `SITE_MODE=client`.

---

## Assumptions

- Demo mode serves multiple demo tenants by slug on one deployment. Client
  deployments are single-tenant, with their own database and infrastructure.
- Timezone is `Asia/Kolkata` by default. All timestamps are stored in UTC and
  rendered in the tenant timezone.
- Currency is INR. Prices are integer rupees.
- Slot granularity is 15 minutes by default, configurable per tenant.
- Deposit is a percentage of the service price (tenant default, optional
  service override). High-risk bookings force a deposit even when the tenant
  normally takes none.
- Pending-payment bookings hold their slot for 15 minutes, then expire via the
  maintenance cron.
- Cancellation refunds apply when a booking is cancelled before the tenant's
  cancellation window; otherwise no refund. Refunds are mock in demo mode.
- Owners sign in with email + password (NextAuth Credentials, JWT sessions).
  Staff do not have logins in v1.
- One cron endpoint, `/api/cron/maintenance`, expires stale unpaid holds. It is
  protected by `CRON_SECRET` and a Postgres advisory lock. Production can call
  the endpoint from any scheduler.
- Rate limiting is an in-process sliding window. It resets on deploy and is
  documented as a single-instance safeguard; production should move it to
  Redis when scaling horizontally.
- AI mock mode is deterministic and supports English, Hindi, and Hinglish for
  the core booking, reschedule, cancel, FAQ, and handoff flows. Real providers
  use tool calling and never receive a blank cheque to invent facts.
- Tenant isolation is enforced in the repository layer: every query takes a
  `tenantId` and every mutation is scoped by it. Route handlers derive the
  tenant only from the session, never from request input. Database RLS is not
  used in v1.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    PUB[Public booking page]
    CHAT[AI chat widget]
    DASH[Owner dashboard]
  end

  subgraph Next["Next.js (App Router)"]
    RH[Route handlers<br/>Zod validation]
    REPO[Tenant-scoped repositories]
    BOOK[lib/booking<br/>slots, create, cancel]
    RISK[lib/risk<br/>rule scorer]
    AI[lib/ai<br/>provider + tools]
    PAY[lib/payments<br/>mock/Razorpay]
    JOB[lib/jobs<br/>hold expiry]
  end

  DB[(PostgreSQL<br/>Prisma)]
  CRON[Scheduler<br/>/api/cron/maintenance]
  RZP[Razorpay]

  PUB --> RH
  CHAT --> RH
  DASH --> RH
  RH --> REPO --> DB
  RH --> BOOK --> REPO
  BOOK --> RISK
  RH --> AI --> BOOK
  RH --> PAY
  RH --> JOB --> DB
  CRON --> JOB
  PAY -. live .-> RZP
  AI -. live .-> LLM[AI provider]
```

### Folder map

```
slotwise/
  app/
    page.tsx                    product landing / sales site
    start/                      setup-request form
    login/                      owner sign-in
    b/[slug]/                   public booking + chat
    dashboard/                  owner app
    api/                        auth, public, dashboard, webhooks, cron
  components/                   shadcn-style UI + product components
  lib/
    auth.ts                     NextAuth config
    db.ts                       Prisma singleton
    repositories/               tenant-scoped data access
    booking/                    slot engine, create/cancel services
    risk/                       no-show scorer
    ai/                         provider abstraction, tools, assistant
    payments/                   mock + Razorpay
    jobs/                       hold expiry
    notifications/              lead email delivery
    validation/                 Zod schemas
    rate-limit.ts
    time.ts                     Asia/Kolkata helpers
  prisma/
    schema.prisma
    migrations/                 includes exclusion constraint SQL
    seed.ts
  tests/                        Vitest unit/integration
  e2e/                          Playwright booking and sales flows
  docker-compose.yml
  Dockerfile
  .env.example
```

---

## Data model (ERD)

```mermaid
erDiagram
  Tenant ||--o{ User : owns
  Tenant ||--o{ Service : offers
  Tenant ||--o{ Staff : employs
  Tenant ||--o{ WorkingHours : defines
  Tenant ||--o{ Holiday : observes
  Tenant ||--o{ Customer : serves
  Tenant ||--o{ Booking : receives
  Tenant ||--o{ Payment : records
  Tenant ||--o{ AiSession : hosts
  Tenant ||--o{ AiMessage : stores

  Staff ||--o{ StaffService : can-do
  Service ||--o{ StaffService : staffed-by
  Staff ||--o{ WorkingHours : works
  Staff ||--o{ Booking : assigned
  Service ||--o{ Booking : booked-as
  Customer ||--o{ Booking : makes
  Booking ||--o{ Payment : paid-by
  AiSession ||--o{ AiMessage : contains

  Tenant {
    string id PK
    string slug UK
    string name
    string brandColor
    string timezone
    int slotIntervalMin
    int depositPercent
    int cancellationWindowHours
    json faqs
  }
  User {
    string id PK
    string tenantId FK
    string email UK
    string passwordHash
    int sessionVersion
    enum role
  }
  Service {
    string id PK
    string tenantId FK
    string name
    int durationMin
    int bufferBeforeMin
    int bufferAfterMin
    int priceInr
    int depositPercent
    bool active
  }
  Staff {
    string id PK
    string tenantId FK
    string name
    string color
    bool active
  }
  WorkingHours {
    string id PK
    string staffId FK
    int dayOfWeek
    int startMinute
    int endMinute
  }
  Holiday {
    string id PK
    string tenantId FK
    string staffId FK
    date date
  }
  Customer {
    string id PK
    string tenantId FK
    string phone
    string name
  }
  Booking {
    string id PK
    string publicToken UK
    string tenantId FK
    string customerId FK
    string serviceId FK
    string staffId FK
    datetime startAt
    datetime endAt
    datetime blockStart
    datetime blockEnd
    enum status
    int amountInr
    int depositInr
    int riskScore
    enum riskLevel
    enum source
  }
  Payment {
    string id PK
    string tenantId FK
    string bookingId FK
    enum provider
    int amountInr
    enum status
  }
  AiSession {
    string id PK
    string tenantId FK
    enum channel
    string phone
    json state
    bool handedOff
  }
  AiMessage {
    string id PK
    string sessionId FK
    string tenantId FK
    enum role
    text content
  }
```

### Double-booking protection

Bookings store `startAt/endAt` (service time) plus `blockStart/blockEnd`
(including service buffers). A PostgreSQL exclusion constraint is added by a
hand-written migration:

```sql
ALTER TABLE "Booking"
  ADD CONSTRAINT booking_staff_no_overlap
  EXCLUDE USING gist (
    "staffId" WITH =,
    tstzrange("blockStart", "blockEnd", '[)') WITH &&
  )
  WHERE ("status" IN ('CONFIRMED', 'PENDING_PAYMENT', 'COMPLETED'));
```

The service also runs creation inside a `SERIALIZABLE` transaction and retries
serialization failures. The constraint is the final authority; overlap errors
map to HTTP 409. Tests fire two simultaneous bookings at the same slot and
assert exactly one wins.

---

## Routes

### Pages

| Route | Purpose |
|---|---|
| `/` | SlotWise sales page, pricing, demo links (demo mode); redirects to booking page in client mode |
| `/start` | Setup-request form (demo mode only) |
| `/login` | Owner sign-in |
| `/b/[slug]` | Branded public booking wizard + AI chat widget |
| `/dashboard` | Today: KPIs, schedule by staff, high-risk list |
| `/dashboard/bookings` | Filterable bookings, status actions, risk badges |
| `/dashboard/customers` | Customer list and visit history |
| `/dashboard/services` | Service CRUD, price, duration, buffers, deposit |
| `/dashboard/staff` | Staff CRUD, service assignment, weekly hours, holidays |
| `/dashboard/analytics` | Revenue, bookings, services, repeat, no-shows, peak hours |
| `/dashboard/settings` | Branding, booking rules, cancellation/refund policy, FAQs |

### API

| Route | Purpose |
|---|---|
| `GET/POST /api/auth/[...nextauth]` | Credentials auth |
| `GET /api/health` | Database health check |
| `GET /api/ping` | DB-free liveness check |
| `GET /api/public/businesses/[slug]` | Public tenant profile, services, staff |
| `GET /api/public/availability` | Slots for date/service/staff |
| `POST /api/public/bookings` | Create booking, risk score, payment order |
| `POST /api/public/bookings/[token]/pay` | Mock capture / verify payment |
| `POST /api/public/chat` | AI assistant turn |
| `POST /api/payments/razorpay/webhook` | Verified Razorpay events |
| `GET/POST /api/cron/maintenance` | Expire stale unpaid booking holds |
| `POST /api/leads` | Store setup request, notify owner by email |
| `GET /api/dashboard/analytics` | Aggregates for charts |
| `POST/PATCH/DELETE /api/dashboard/services` | Service CRUD |
| `POST/PATCH/DELETE /api/dashboard/staff` | Staff CRUD + hours/holidays |
| `POST /api/dashboard/bookings/[id]/status` | Complete, no-show, cancel |
| `POST /api/dashboard/settings` | Tenant settings |

Every route validates with Zod, returns typed JSON errors, and applies the
session tenant for dashboard routes. Public create/chat/availability routes are
rate limited.

---

## Build phases (completed)

- **Foundation:** Next.js 14, TypeScript, Tailwind, Prisma schema + migrations +
  exclusion constraint, NextAuth credentials with session versioning, Docker.
- **Tenant data layer + seed:** tenant-scoped repositories, deterministic seed
  for two demo businesses, isolation tests.
- **Booking engine + tests:** pure slot generator with timezone, buffers,
  holidays, multiple shifts; availability API; create/cancel service; risk
  scorer; race tests.
- **Public booking flow:** branded booking wizard, mock UPI payment, Razorpay
  live adapter + webhook, cancellation policy, `.ics` download.
- **Owner dashboard:** today, bookings, customers, services, staff, hours,
  holidays, settings, responsive layout.
- **AI assistant:** provider abstraction (mock, OpenAI-compatible, Anthropic),
  tool calling, Hinglish mock flows, web chat, handoff.
- **Risk and analytics:** explainable scorer, high-risk deposit override,
  Recharts analytics dashboard, hold expiry maintenance cron.
- **Sales site, legal, and operations:** pricing, setup-request leads with
  Brevo + Postgres, legal pages, client mode, Render/Neon free demo setup,
  backups, keepalive, deployment verification.
- **Quality:** unit, integration, Playwright E2E, build, and deployment checks.

---

## Testing strategy

- **Vitest unit:** slot generation (duration, buffers, overlapping bookings,
  holidays, multiple shifts, timezone, past cutoff), risk scoring weights and
  thresholds, password hashing, lead validation.
- **Vitest integration (Postgres):** tenant isolation across repositories and
  APIs, double-booking race, payment reconciliation, lead capture, account
  security/session versioning, health/cron, AI mock booking flow.
- **Playwright:** public booking from `/b/demo-salon` through mock payment to
  confirmation; owner login and booking visibility; sales/setup-request flow;
  account security; AI assistant.
- CI-friendly scripts: `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`.
- Integration tests use the configured test database and never target the
  production demo database.

## Operational notes

- `docker compose up --build` starts Postgres, applies migrations, seeds if
  empty, then starts Next.js on `http://localhost:3100`.
- Demo logins: `owner@demo-salon.test` / `demo1234` and
  `owner@demo-clinic.test` / `demo1234`.
- Cron: `GET` or `POST /api/cron/maintenance` with
  `Authorization: Bearer $CRON_SECRET`.
- Real integrations are enabled one at a time:
  `PAYMENTS_MODE=live`, `AI_PROVIDER=openai|anthropic`.
- If a real integration fails, the app surfaces the error and keeps the demo
  usable; there is no silent fallback that invents a payment.
- Launch pricing: Starter ₹1,499/month + ₹4,999 setup; Growth ₹2,999/month +
  ₹9,999 setup; Multi-site ₹4,999/month + ₹19,999 setup (GST extra).
