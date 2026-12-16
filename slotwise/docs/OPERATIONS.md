# SlotWise operations runbook

Audience: Polarbeam Studio operator. Covers the free demo/sales deployment and paid client stacks.

> Secrets live only in Render, GitHub Actions repository secrets, and your password manager. Never paste secrets into tickets, docs, commits, or chat.

## 1. Topology

### Demo + sales (`https://slotwise.polarbeam.dev`) — free

| Piece | Setting |
| --- | --- |
| Web | Render free Docker service (`slotwise/`), health `/api/health`, region Singapore |
| Database | Neon free Postgres (permanent, 1 GB, 100 CU-hours/project/month, 6-hour restore history) |
| Keepalive | GitHub Actions `slotwise-keepalive.yml`: `/api/ping` every 10 min (does **not** touch the DB), `/api/cron/messages` every 30 min |
| Backup | GitHub Actions `slotwise-backup.yml`: nightly encrypted `pg_dump` artifact (7-day retention) |
| DNS | Cloudflare `slotwise` CNAME → Render hostname, DNS-only (grey cloud) |

Free-tier notes: Render sleeps after 15 min idle and takes ~1 min to wake; 750 instance hours/month covers one always-warm service (744 h in a 31-day month). Scheduled GitHub Actions can be delayed. Scheduled workflows are disabled after 60 days of repo inactivity — any push or manual `workflow_dispatch` re-enables them. If `/api/ping` is unavailable, the service sleeps; the first visitor waits for a cold start.

GitHub repository secrets/variables for the demo:

- Secrets: `SLOTWISE_CRON_SECRET` (matches Render `CRON_SECRET`), `SLOTWISE_DATABASE_URL` (Neon direct connection string), `SLOTWISE_BACKUP_PASSPHRASE` (strong random passphrase, also in password manager).
- Variable (optional): `SLOTWISE_URL` — defaults to `https://slotwise.polarbeam.dev`.
- Render env: `DATABASE_URL`, `NEXTAUTH_SECRET`, `CRON_SECRET`, `BREVO_API_KEY` (optional; leads are stored regardless), plus non-secret defaults from `render.yaml`.

### Paid client stack — ~$14/month minimum

Render web `0.5c-512mb` (~$7), Render Postgres `0.1c-256mb` (~$6), Render cron (~$1). Per-client setup in `docs/CLIENT_ONBOARDING.md`.

## 2. Deploying the demo (one-time)

1. Create a Neon project (Singapore/AWS ap-southeast-1) → copy the **direct** connection string (host without `-pooler`).
2. Render → New → Blueprint → repo `YashVerm-A/polarbeam-studio`, branch `main`, uses root `render.yaml`.
3. Fill `DATABASE_URL` (Neon) and optional `BREVO_API_KEY` in the Render dashboard. Render generates `NEXTAUTH_SECRET` and `CRON_SECRET`.
4. Render builds (CI must be green; `autoDeployTrigger: checksPass`), entrypoint runs migrations and seeds demo tenants, health check `/api/health`.
5. Cloudflare → add `slotwise` CNAME to the Render service hostname (`*.onrender.com`), DNS-only, and set the custom domain in Render so TLS is issued.
6. Set `APP_URL`/`NEXTAUTH_URL` to `https://slotwise.polarbeam.dev` if they were not set in the blueprint.
7. GitHub repo → Settings → Secrets and variables → Actions: add `SLOTWISE_CRON_SECRET` (copy Render's `CRON_SECRET`), `SLOTWISE_DATABASE_URL`, `SLOTWISE_BACKUP_PASSPHRASE`.
8. Run `slotwise-keepalive` via **Run workflow** to confirm ping + cron; run `slotwise-backup` once and confirm the artifact.
9. From local machine:
   ```bash
   cd slotwise
   pnpm verify:deployment -- --url https://slotwise.polarbeam.dev --mode demo
   ```
10. Run a test lead through `/start` and confirm it appears in `pnpm leads:list` (with `DATABASE_URL` pointing at Neon) and arrives at `hello@polarbeam.dev` via Brevo.

## 3. Migrations and deploys

- Demo: push to `main` → CI (`typecheck`, unit, integration, build) → Render deploy; entrypoint runs `prisma migrate deploy` because `MIGRATE_ON_START=true`.
- Client: Render pre-deploy command `pnpm prisma migrate deploy`; `MIGRATE_ON_START=false`.
- Migrations must be backwards-compatible for one deploy (expand/contract) so a rollback does not break data.
- Neon free computes scale to zero. Wake the database (Neon SQL Editor → `select 1;`) before changing `DATABASE_URL` or deploying code that runs migrations. A cold compute can exceed the entrypoint's retry window and fail the deploy with Prisma `P1001`.
- Before any destructive migration or plan change, take a logical backup (section 5).
- Demo reset of demo tenants only: `pnpm db:seed` (never run on a client database; the seed refuses when `SITE_MODE=client`).

## 4. Monitoring and alerts

- `/api/health` — DB check; used by Render, Docker, and uptime monitors. Returns 503 on DB failure.
- `/api/ping` — DB-free liveness; used by the 10-minute keepalive.
- `/api/cron/messages` — requires `Authorization: Bearer $CRON_SECRET`; returns 401 without it. Concurrent runs are skipped via Postgres advisory lock (`{ ok: true, skipped: true }`).
- GitHub Actions failure emails for keepalive/cron and backup.
- Client stacks: add UptimeRobot (free) HTTP(s) monitor on `https://<domain>/api/health` every 5 minutes, alert to `hello@polarbeam.dev`; enable Render deploy-failure and service-unhealthy notifications.
- Demo relies on Actions failure emails plus a daily check (the backup workflow fails if the dump fails).

Weekly operator check:

- [ ] Any failed messages in the dashboard or backup/cron failures in Actions.
- [ ] Pending payments or expired holds behaving correctly.
- [ ] Neon usage (storage < 1 GB, compute < 100 CU-hours); Render instance hours.
- [ ] Leads received and replied to (`pnpm leads:list`).
- [ ] Client stacks: Render events, DB disk, PITR window, failed webhooks.

## 5. Backups and restore

RPO target ≤ 24 h, RTO ≤ 2 h for a single-location client.

### What exists

| Environment | Backup |
| --- | --- |
| Demo | Neon free 6-hour restore history + nightly encrypted logical dump artifact (7 days, restored into a transient Postgres every night) + lead email copy |
| Client | Render Postgres PITR (Hobby 3 days, Pro 7 days) + logical dump before migrations/plan changes |

### Take a logical dump manually

```bash
# Custom format (recommended for restore)
pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" > slotwise-$(date +%F).dump

# Plain SQL alternative
pg_dump --no-owner --no-privileges "$DATABASE_URL" > slotwise-$(date +%F).sql
```

If `pg_dump` is not installed locally, use Docker matching the server major version:

```bash
# Neon currently runs Postgres 18; match pg_dump to the server major version.
docker run --rm postgres:18-alpine pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" > slotwise-$(date +%F).dump
```

Store backups encrypted outside the public repo (password manager attachment or private storage). The GitHub backup artifact is encrypted with `SLOTWISE_BACKUP_PASSPHRASE`; without the passphrase it cannot be read.

### Restore drill (demo nightly dump)

1. Download the latest `slotwise-demo-backup` artifact from GitHub Actions (unzip).
2. Decrypt:
   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -pass env:SLOTWISE_BACKUP_PASSPHRASE \
     -in slotwise-demo-YYYY-MM-DD.dump.enc -out restore.dump
   ```
3. Create a scratch Postgres database (local Docker is fine):
   ```bash
   docker run --rm -d --name slotwise-restore -e POSTGRES_PASSWORD=restore -e POSTGRES_DB=restore -p 5435:5432 postgres:18-alpine
   ```
4. Restore (connect as the database owner and ensure the `btree_gist` extension can be created):
   ```bash
   pg_restore --no-owner --no-privileges --clean --if-exists \
     -d "postgresql://postgres:restore@localhost:5435/restore" restore.dump
   ```
   If `pg_restore` is not installed locally, run it via `docker run --rm -i --network host postgres:18-alpine pg_restore ...`.
5. Verify counts:
   ```bash
   psql "postgresql://postgres:restore@localhost:5435/restore" -c \
     'select (select count(*) from "Tenant") tenants, (select count(*) from "Booking") bookings, (select count(*) from "Lead") leads;'
   ```
6. Remove the scratch container (`docker rm -f slotwise-restore`).

### Restore drill (client Render backup)

1. Render Postgres → Backups → restore to a **new** database (never overwrite the live DB during a drill).
2. Run the same count verification against the new database.
3. To promote: pause the web service, update `DATABASE_URL` to the restored database, run `pnpm prisma migrate deploy`, redeploy, verify `/api/health`, then keep the old database until the quiet period ends. Delete resources only after written owner confirmation and the retention window.

## 6. Incident response

1. **Acknowledge** — note time, affected stack, symptom, and whether customer data or payments are involved.
2. **Contain** — if credentials are suspected leaked, rotate them immediately (section 7); if abuse, disable the affected route/user or suspend the deployment.
3. **Diagnose** — check Render events/logs, `/api/health`, Neon/Render metrics, recent deploys, failed messages, webhook logs.
4. **Recover** — roll back to the previous Render deploy or restore from backup (section 5). Prefer restoring to a new DB and switching `DATABASE_URL`.
5. **Communicate** — tell affected client(s) within 24 hours with facts, impact, and next update time. For personal-data breaches, follow applicable Indian legal notification requirements with the client.
6. **Review** — write a short post-incident note (no secrets/PII) with root cause and follow-up actions.

Common issues:

- **Site asleep / slow first response** — check keepalive workflow; run `workflow_dispatch`; confirm `SLOTWISE_URL` and that Render service is not suspended.
- **`/api/health` 503** — DB unreachable; check Neon/Render status, connection limit, `DATABASE_URL` (direct vs pooled), suspended DB.
- **Cron 401** — `SLOTWISE_CRON_SECRET` does not match Render `CRON_SECRET`; update both together.
- **Cron returns `skipped: true`** — another run holds the advisory lock; normal, check again in 10 minutes.
- **Messages queued but not sent** — dashboard Messages page shows `FAILED` with reason; check WhatsApp mode/token/template approval.
- **Lead email missing** — lead is in DB: `pnpm leads:list`; check Brevo key, sender verification, and `LEAD_NOTIFY_EMAIL`.

## 7. Key rotation

Rotate without code changes:

- `NEXTAUTH_SECRET`: Render env → new `openssl rand -base64 32` → redeploy. This signs out all owner/demo sessions.
- `CRON_SECRET`: generate new value → update Render web env → update GitHub secret `SLOTWISE_CRON_SECRET` (or client cron job env) in the same window → redeploy/test cron. Old secret stops working immediately.
- `BREVO_API_KEY`: create a new transactional-only key in Brevo → update Render env → redeploy → revoke old key.
- `DATABASE_URL` / DB password: rotate in Neon/Render → update Render env → redeploy.
- Razorpay keys/webhook secret: rotate in Razorpay dashboard → update Render env → update webhook secret → redeploy; verify with a small test payment/refund.
- WhatsApp tokens: generate new system-user token in Meta → update Render env → redeploy; rotate app secret if webhook signature failures are suspected.
- `SLOTWISE_BACKUP_PASSPHRASE`: update GitHub secret; take a fresh backup and test decrypt before relying on it.

Never commit secrets. If a secret is ever committed or shared in plain text, rotate it immediately and remove it from the repo (assume it is compromised even after history rewrite).

## 8. Upgrades

- Merge to `main`; CI runs typecheck, unit, integration, build. Demo deploys first (Render `checksPass`).
- Upgrade one pilot client next, verify `pnpm verify:deployment -- --mode client --slug <slug>` and a test booking.
- Roll out to remaining clients.
- Keep the previous Render deploy available for rollback; rollback only safe when the migration was expand/contract.

## 9. Offboarding

1. Confirm cancellation in writing (30 days' notice) and final invoice.
2. Export the client's data: `pg_dump` custom/plain format + CSV exports as agreed in the quote; deliver via secure link to the owner.
3. Ask the client to remove any Polarbeam webhook endpoints/keys from their Razorpay/Meta/AI accounts and revoke our access.
4. Suspend the Render web service and cron job (stops billing and traffic).
5. Keep the database and final backup for the agreed retention window (default 30 days unless the contract says otherwise).
6. After the retention window and written confirmation, delete the Render service, database, cron job, DNS records, and any local backups. Document deletion dates.
7. Remove the client's secrets from GitHub/Vercel/password manager records as applicable.

## 10. Known gaps (accepted for v1)

- No strict CSP (Next.js inline bootstrap + Razorpay Checkout need nonce work).
- In-process rate limiting works per single instance; fine for one Render instance, replace with Redis/edge if scaling horizontally.
- No admin UI for leads (CLI + email).
- No off-site encrypted backup chain beyond the demo nightly dump and Render PITR.
- No self-serve signup; provisioning is manual.
- No RLS/audit logs; repository layer enforces `tenantId` and tests prove isolation.
