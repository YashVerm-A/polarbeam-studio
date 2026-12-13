# SlotWise — Build Plan

SlotWise is a multi-tenant, AI-assisted booking and customer-support SaaS for
appointment businesses in India: salons, clinics, gyms, tutors, and studios.
It is also demo 07 in the Polarbeam Studio portfolio.

The product has two faces:

- A **public booking page** at `/b/[slug]` with tenant branding, live slots,
  deposits via UPI/Razorpay, and an AI chat assistant.
- An **owner dashboard** with today's schedule, bookings, customers, services,
  staff, hours, holidays, message log, WhatsApp simulator, risk badges,
  analytics, and settings.

Everything runs with **zero API keys**. Payments, WhatsApp, and AI default to
mock mode. Real adapters exist behind env flags.

---

## Assumptions

- Single deployment serves every tenant; routing is by business slug.
- Timezone is `Asia/Kolkata` by default. All timestamps are stored in UTC and
  rendered in the tenant timezone.
- Currency is INR. Prices are integer rupees.
- Slot granularity is 15 minutes by default, configurable per tenant.
- Deposit is a percentage of the service price (tenant default, optional
  service override). High-risk bookings force a deposit even when the tenant
  normally takes none.
- Pending-payment bookings hold their slot for 15 minutes, then expire.
- Cancellation refunds apply when a booking is cancelled before the tenant's
  cancellation window; otherwise no refund. Refunds are mock in demo mode.
- Owners sign in with email + password (NextAuth Credentials, JWT sessions).
  Staff do not have logins in v1.
- One Cron endpoint processes due reminders and win-back messages. A dashboard
  button can trigger the same job for demos. Production can call the endpoint
  from any scheduler.
- Rate limiting is an in-process sliding window. It resets on deploy and is
  documented as a single-instance safeguard; production should move it to
  Redis.
- AI mock mode is deterministic and supports English, Hindi, and Hinglish for
  the core booking, reschedule, cancel, FAQ, and handoff flows. Real providers
  use tool calling and never receive a blank cheque to invent facts.
- WhatsApp mock mode logs messages and provides a simulator. Real mode uses the
  Meta Cloud API with template names.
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
    WA[lib/whatsapp<br/>templates + client]
    JOB[lib/jobs<br/>queue + cron]
  end

  DB[(PostgreSQL<br/>Prisma)]
  CRON[Scheduler<br/>/api/cron/messages]
  META[WhatsApp Cloud API]
  RZP[Razorpay]

  PUB --> RH
  CHAT --> RH
  DASH --> RH
  RH --> REPO --> DB
  RH --> BOOK --> REPO
  BOOK --> RISK
  RH --> AI --> BOOK
  RH --> PAY
  RH --> WA
  JOB --> WA
  JOB --> DB
  CRON --> JOB
  PAY -. live .-> RZP
  WA -. live .-> META
```

### Folder map

```
slotwise/
  app/
    (marketing)/page.tsx        product landing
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
    whatsapp/                   templates, client, inbound pipeline
    jobs/                       reminders, win-back, queue
    validation/                 Zod schemas
    rate-limit.ts
    time.ts                     Asia/Kolkata helpers
  prisma/
    schema.prisma
    migrations/                 includes exclusion constraint SQL
    seed.ts
  tests/                        Vitest unit/integration
  e2e/                          Playwright booking flow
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
  Tenant ||--o{ Message : logs
  Tenant ||--o{ AiSession : hosts
  Tenant ||--o{ AiMessage : stores

  Staff ||--o{ StaffService : can-do
  Service ||--o{ StaffService : staffed-by
  Staff ||--o{ WorkingHours : works
  Staff ||--o{ Booking : assigned
  Service ||--o{ Booking : booked-as
  Customer ||--o{ Booking : makes
  Customer ||--o{ Message : receives
  Booking ||--o{ Payment : paid-by
  Booking ||--o{ Message : triggers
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
    string whatsappPhoneNumberId
    json faqs
  }
  User {
    string id PK
    string tenantId FK
    string email UK
    string passwordHash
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
    bool optOut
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
  Message {
    string id PK
    string tenantId FK
    string customerId FK
    string bookingId FK
    enum kind
    enum direction
    enum status
    datetime scheduledAt
    text body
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
| `/` | SlotWise product landing, demo links, feature overview |
| `/login` | Owner sign-in with demo credentials |
| `/b/[slug]` | Branded public booking wizard + AI chat widget |
| `/dashboard` | Today: KPIs, schedule by staff, high-risk list |
| `/dashboard/bookings` | Filterable bookings, status actions, risk badges |
| `/dashboard/customers` | Customer list, visit history, opt-out status |
| `/dashboard/services` | Service CRUD, price, duration, buffers, deposit |
| `/dashboard/staff` | Staff CRUD, service assignment, weekly hours, holidays |
| `/dashboard/messages` | Message log, queued reminders, filters |
| `/dashboard/whatsapp` | Mock WhatsApp simulator and conversation view |
| `/dashboard/analytics` | Revenue, bookings, services, repeat, no-shows, peak hours |
| `/dashboard/settings` | Branding, booking rules, cancellation/refund policy, FAQs |

### API

| Route | Purpose |
|---|---|
| `GET/POST /api/auth/[...nextauth]` | Credentials auth |
| `GET /api/public/businesses/[slug]` | Public tenant profile, services, staff |
| `GET /api/public/availability` | Slots for date/service/staff |
| `POST /api/public/bookings` | Create booking, risk score, payment order |
| `POST /api/public/bookings/[token]/pay` | Mock capture / verify payment |
| `POST /api/public/chat` | AI assistant turn |
| `POST /api/payments/razorpay/webhook` | Verified Razorpay events |
| `GET/POST /api/whatsapp/webhook` | Meta verification + inbound messages |
| `POST /api/cron/messages` | Process due reminders/win-back |
| `GET /api/dashboard/analytics` | Aggregates for charts |
| `POST/PATCH/DELETE /api/dashboard/services` | Service CRUD |
| `POST/PATCH/DELETE /api/dashboard/staff` | Staff CRUD + hours/holidays |
| `POST /api/dashboard/bookings/[id]/status` | Complete, no-show, cancel |
| `POST /api/dashboard/settings` | Tenant settings |
| `POST /api/dashboard/messages/run` | Run due queue for demo |
| `POST /api/dashboard/whatsapp/simulate` | Inbound mock WhatsApp message |

Every route validates with Zod, returns typed JSON errors, and applies the
session tenant for dashboard routes. Public create/chat/availability routes are
rate limited.

---

## Build phases

### Phase 0 — Foundation
- Scaffold Next.js 14, TypeScript, Tailwind, shadcn-style components.
- Prisma schema, client singleton, migration + exclusion constraint.
- NextAuth credentials, login page, middleware, seeded owners.
- Dockerfile, compose, `.env.example`.
- **Verify:** dev server boots, login works, `docker compose up` reaches app.
- **Commit:** `feat(slotwise): scaffold app, auth, and database`.

### Phase 1 — Tenant data layer + seed
- Tenant-scoped repositories for every model.
- Seed two businesses (salon + clinic), services, staff, hours, holidays,
  customers, 30 days of bookings, payments, messages, analytics history.
- **Verify:** seed is idempotent; isolation tests pass.
- **Commit:** `feat(slotwise): add tenant-scoped data layer and seed`.

### Phase 2 — Booking engine + tests
- Pure slot generator with timezone, buffers, holidays, multiple shifts.
- Availability API, create/cancel service, risk scorer.
- Exclusion constraint + serializable transaction + race test.
- Unit tests for slots, buffers, holidays, DST-safe conversion, risk score.
- **Verify:** all tests pass; race test produces exactly one booking.
- **Commit:** `feat(slotwise): add booking engine and slot tests`.

### Phase 3 — Public booking flow
- Branded `/b/[slug]`, service/staff/date/slot wizard, details form.
- Mock UPI payment and confirmation; Razorpay live adapter + webhook.
- Cancellation policy and `.ics` download.
- **Verify:** Playwright books `/b/demo-salon` end to end in mock mode.
- **Commit:** `feat(slotwise): add public booking and payments`.

### Phase 4 — Owner dashboard
- Today schedule, KPI cards, bookings table + filters, customer list,
  services and staff management, hours/holidays, settings.
- Responsive sidebar, loading/empty states, risk badges.
- **Verify:** CRUD flows and dashboard rendering at 1440/390.
- **Commit:** `feat(slotwise): add owner dashboard`.

### Phase 5 — AI assistant
- Provider abstraction (mock, OpenAI-compatible, Anthropic) with tool calling.
- Mock NLU for English/Hindi/Hinglish; tool-backed facts only.
- Chat widget on public page; booking/reschedule/cancel/handoff.
- WhatsApp webhook + mock simulator.
- **Verify:** Hinglish chat books a slot; FAQ prices match DB; handoff works.
- **Commit:** `feat(slotwise): add AI assistant and WhatsApp flow`.

### Phase 6 — Automation, risk, analytics
- Confirmation/24h/2h/review/win-back templates, opt-out, queued log.
- Cron job + dashboard run; high-risk deposit/extra reminder.
- Analytics queries + Recharts page.
- **Verify:** due messages process; analytics totals match seed; risk badges show.
- **Commit:** `feat(slotwise): add messaging automation and analytics`.

### Phase 7 — Quality pass
- Rate limiting, webhook signature verification, error boundaries.
- Playwright E2E, full test suite, mobile/a11y checks, screenshots.
- **Verify:** `pnpm test`, `pnpm test:e2e`, manual 390/1440 QA.
- **Commit:** `test(slotwise): add E2E coverage and harden public APIs`.

### Phase 8 — Docs and studio integration
- README (overview, mermaid, 5-command setup, walkthrough, env, go-live,
  onboard a client in 10 minutes), DEMO_SCRIPT.md, PRICING_IDEAS.md.
- Add SlotWise as project 07 in the Polarbeam hub + case study.
- **Verify:** fresh `docker compose up --build` passes the DONE-WHEN script.
- **Commit:** `docs(slotwise): finish onboarding docs and portfolio entry`.

---

## Testing strategy

- **Vitest** unit: slot generation (duration, buffers, overlapping bookings,
  holidays, multiple shifts, timezone, past cutoff), risk scoring weights and
  thresholds, message template rendering, rate limiter.
- **Vitest integration (Postgres)**: tenant isolation across repositories and
  APIs, double-booking race, payment reconciliation, AI mock booking flow.
- **Playwright**: public booking from `/b/demo-salon` through mock payment to
  confirmation; then owner login and booking visible with risk badge.
- CI-friendly scripts: `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`.
- Test database is separate (`slotwise_test`) and migrated before integration
  tests; tests never target the demo database.

## Operational notes

- `docker compose up --build` starts Postgres, applies migrations, seeds if
  empty, then starts Next.js on `http://localhost:3100`.
- Demo logins: `owner@demo-salon.test` / `demo1234` and
  `owner@demo-clinic.test` / `demo1234`.
- Cron: `GET /api/cron/messages` with `Authorization: Bearer $CRON_SECRET`.
- Real integrations are enabled one at a time:
  `PAYMENTS_MODE=live`, `WHATSAPP_MODE=live`, `AI_PROVIDER=openai|anthropic`.
- If a real integration fails, the app surfaces the error and keeps the demo
  usable; there is no silent fallback that invents a payment or message.
