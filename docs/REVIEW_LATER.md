# Review later

Decisions that are intentionally deferred, plus files kept for a reason. The
launch-critical decisions (hosting, inbound email, outbound email, form
provider) are already made and recorded in `docs/DEPLOYMENT_LOG.md`.

## Resolved

- **Deployment:** Cloudflare Pages Direct Upload through GitHub Actions and
  Wrangler. There is no Pages Git integration.
- **Inbound email:** Cloudflare Email Routing with a verified destination and a
  single `hello@polarbeam.dev` forward. No Google Workspace and no Google MX.
- **Outbound email:** Brevo with an authenticated `polarbeam.dev` sender domain
  and an active `hello@polarbeam.dev` sender.
- **Contact form:** `/api/contact` Pages Function, Brevo transactional API,
  origin check, honeypot, and a best-effort per-IP rate limit.
- **Analytics:** Cloudflare Web Analytics automatic setup is disabled. The
  site serves no analytics or ad beacon.
- **Asset caching:** zone Browser Cache TTL is 0 and page-owned CSS/JS
  revalidate, so a deploy is visible immediately while files remain unhashed.
- **Old repository:** `YashVerm-A/northbeam-studio` does not exist. No cleanup
  remains.
- **License:** no open-source licence is granted. Copyright is all rights
  reserved; this is stated in `README.md`.

## Decisions needed from you

- **Public phone number:** the number in `site.config.mjs` is rendered as a
  call link on the live site and in the enquiry form. Confirm it is the number
  you want public, or remove it and keep email-only contact.
- **Brevo key scope:** the Pages secret currently uses the account-wide
  `BREVO_API_KEY` because a transactional-only key was not available. Create a
  transactional key and add it as `BREVO_FORM_API_KEY` when convenient.
- **DMARC policy:** currently `p=none`. Move to `p=quarantine` and then
  `p=reject` after two to four weeks of clean authentication results.
- **Search Console:** optional; not configured during this run.
- **SlotWise hosting:** `render.yaml` is kept in case SlotWise stays on Render.
  Remove it if SlotWise is hosted elsewhere.

## Kept, not deleted

- `slotwise/.env.example` — placeholder-only; keep while SlotWise is in the
  repo.
- `slotwise/*` documentation — review for old repository links when SlotWise is
  next updated. Launch-critical pages outside `docs/` have no stale studio name.
- `python/` — CutOut and ReplyIQ service examples linked from case studies.
- `aws/` — PixelPress SAM blueprint linked from its case study.
- `assets/shots/` — demo screenshots used by the case studies.
- `docs/PLAN.md` — archived initial plan; some assumptions are superseded by
  this file and `docs/MANUAL_STEPS.md`.
- `/Users/yashverma/polarbeam-backup-2026-12-13-1854.zip` — keep until the live
  site has been stable for at least a week.
