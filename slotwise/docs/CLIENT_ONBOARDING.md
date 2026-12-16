# Client onboarding checklist

Run this for every paying client. Target: one week from receiving complete business details to go-live.

> Never commit or paste real credentials into tickets, docs, or chat. Put secrets straight into Render's Environment tab. Replace every `<placeholder>`.

## 0. Before provisioning

- [ ] Signed quote and these terms accepted (`docs/QUOTE_TEMPLATE.md`, `/terms`, `/refund-policy`).
- [ ] Setup fee invoice paid (and first month, per the quote).
- [ ] Collect from the client:
  - Business legal name, address, phone, email, city, brand colour.
  - Logo/initials preference, tagline, description.
  - Service list: name, duration, buffers, price, deposit override per service.
  - Staff list: names, titles, services, weekly hours.
  - Upcoming holidays / time off.
  - Cancellation window, refund policy text, FAQs (5–10), deposit default %.
  - Domain (or agree on `<slug>.polarbeam.dev` interim).
  - Razorpay account access/keys and webhook secret (or agree to start in mock mode).
  - AI provider choice/key if they bring their own (Growth).
- [ ] Confirm the client's booking slug: lowercase letters, numbers, hyphens only.

## 1. Provision the paid Render stack

Client stacks are **never** deployed on free tiers. Use the client's setup fee.

Region: Singapore (closest to India). Workspace: Hobby or Pro per quote (backup history: 3 days Hobby, 7 days Pro).

1. **Postgres** — Render Postgres `0.1c-256mb`, 15 GB disk, same region as web. Copy the **internal** connection string.
2. **Web service** — Render Docker web service, repo `YashVerm-A/polarbeam-studio`, branch `main`, root directory `slotwise` (Dockerfile path `./Dockerfile` relative to that directory), plan Starter `0.5c-512mb`.
   - Health check path: `/api/health`
   - Pre-deploy command: `pnpm prisma migrate deploy`
   - Auto-deploy: `checksPass`
3. **Cron job** — Render cron, same Docker image/context, schedule `*/10 * * * *`, command:
   ```sh
   node -e "fetch(process.env.APP_URL + '/api/cron/maintenance', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.CRON_SECRET } }).then((r) => { console.log(r.status); process.exit(r.ok ? 0 : 1); }).catch((e) => { console.error(e.message); process.exit(1); })"
   ```
   Add `APP_URL`, `CRON_SECRET`, `MIGRATE_ON_START=false` and `SEED_ON_START=false` to the cron job's environment (the Docker entrypoint runs before the command, so these flags stop it migrating/seeding on every tick).

## 2. Environment variables (Render web service)

Use `.env.client.example` as the checklist.

- [ ] `DATABASE_URL` — Render Postgres internal URL.
- [ ] `APP_URL` and `NEXTAUTH_URL` — `https://<client-domain>` (or interim host).
- [ ] `NEXTAUTH_SECRET` — `openssl rand -base64 32`.
- [ ] `CRON_SECRET` — second `openssl rand -base64 32` value (share with the cron job only).
- [ ] `SITE_MODE=client`
- [ ] `SINGLE_TENANT_SLUG=<slug>`
- [ ] `SITE_NAME=<Client business name>`
- [ ] `SALES_EMAIL=<owner email>` (shown on login help line).
- [ ] `MIGRATE_ON_START=false` (pre-deploy command runs migrations).
- [ ] `SEED_ON_START=false`
- [ ] `PAYMENTS_MODE=mock` until live keys are ready, then `live` + `RAZORPAY_*`.
- [ ] `AI_PROVIDER=mock` (or `openai`/`anthropic` per plan).

## 3. Domain

1. Add the client's domain (e.g. `book.client.com`) in Render → Settings → Custom Domains.
2. Create the DNS record at the client's DNS provider as instructed by Render (CNAME to the Render hostname; Cloudflare proxy off / DNS-only for simplicity).
3. Wait for Render TLS to show issued, then confirm `https://<domain>/api/health` returns 200.

## 4. First deploy, migrate, tenant

1. Trigger the first deploy. The pre-deploy command applies migrations.
2. Verify: `curl -fsS https://<domain>/api/health` returns `{"ok":true,...}`.
3. Create the tenant and owner login (from a machine with `DATABASE_URL` set to the client DB, or Render Shell):
   ```bash
   DATABASE_URL="<client-db-url>" pnpm tenant:create -- \
     --name "<Client business name>" \
     --slug "<slug>" \
     --email "<owner email>" \
     --phone "<client phone>" \
     --city "<city>"
   ```
   The script prints a generated password. Deliver it over a private channel (call or disappearing message), not email. Ask the owner to change it on first sign-in.
4. Confirm `SINGLE_TENANT_SLUG` matches the tenant slug. `GET /` must redirect to `/b/<slug>`; `/start` must 404.

## 5. Configure the business

Sign in as the owner at `https://<domain>/login` and complete, in order:

- [ ] **Settings** — name, tagline, description, phone, email, address, city, brand colour, deposit %, cancellation window, refund policy, FAQs.
- [ ] **Services** — every service with duration, buffers, price, deposit override.
- [ ] **Team & hours** — staff, assigned services, weekly working hours.
- [ ] **Time off** — holidays and planned absences.
- [ ] Review seeded/empty data: ensure no demo tenants exist. `pnpm leads:list` is sales-only and not used on client DBs.

## 6. Integrations

### Razorpay (if live)

- [ ] Client's Razorpay KYC approved; API keys generated.
- [ ] `PAYMENTS_MODE=live`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` set in Render.
- [ ] Webhook in Razorpay → `https://<domain>/api/payments/razorpay/webhook`, events `payment.captured`, `payment.failed`, `refund.processed`; set `RAZORPAY_WEBHOOK_SECRET`.
- [ ] Redeploy/restart web service.
- [ ] Make one small real booking and refund it from Razorpay dashboard; confirm booking, payment and refund in the dashboard.

### AI assistant (Growth)

- [ ] `AI_PROVIDER` + key set. Ask 3 sample questions in chat, confirm grounded answers, then test human handoff.

## 7. Smoke tests

Run from a machine that can reach the site:

```bash
cd slotwise
DATABASE_URL="<client-db-url>" pnpm verify:deployment -- \
  --url https://<domain> --mode client --slug <slug>
```

Expected: health, ping, cron 401, root redirect, booking page, clean login, security headers, robots/sitemap, `/start` 404 all pass.

Then manually:

- [ ] Create a test booking on a phone; pay deposit (mock or Razorpay test as configured); confirm receipt and `.ics`.
- [ ] Confirm the booking appears on Today, Bookings, Customers with its payment status.
- [ ] Trigger the cron job once from Render (or wait 10 min); confirm status 200 and stale unpaid holds expire.
- [ ] Sign in as owner; change password in Settings → Security; confirm sign-out and re-login with new password works and old password fails.
- [ ] Try a second browser session; after password change, the old session must be signed out.
- [ ] Check `/api/cron/maintenance` without auth returns 401.
- [ ] Check that no other tenant data is visible (there should be only one tenant in the DB).

## 8. Handover and go-live

- [ ] Send the owner: booking link, login link, how to change password, how to add services/staff/holidays, support contact, and billing start date.
- [ ] 15-minute handover call: book a test appointment live, show Today/Bookings/Customers/Analytics/Settings, explain refunds/cancellations.
- [ ] Confirm monitoring: `/api/health` uptime check set to 5 minutes, alert to `hello@polarbeam.dev`; Render alerts enabled.
- [ ] Confirm backup policy: Render PITR window per plan; take a manual logical backup before handover and after any bulk data load.
- [ ] Record go-live date, domain, Render service/DB ids, cron job, integration status and next invoice date in the client register (not in git).
- [ ] Schedule a 7-day check-in.

## 9. Access handover vs. retained access

- Client owns their domain, Razorpay, AI provider accounts, and their data.
- Polarbeam retains Render/DB admin to operate the deployment; document this in the quote/DPA.
- On offboarding follow `docs/OPERATIONS.md#offboarding`.
