# Manual steps and post-launch runbook

Everything below is either already configured (kept here as the source of
truth) or still needs the account owner. No step requires Google Workspace, and
no step should create Google MX or SPF records.

## Already configured

| Area              | State                                                                  |
| ----------------- | ---------------------------------------------------------------------- |
| GitHub repository | Public `YashVerm-A/polarbeam-studio`, `main` protected, CI required    |
| Hosting           | Cloudflare Pages `polarbeam-studio`, Direct Upload from GitHub Actions |
| Custom domains    | `polarbeam.dev` active; `www.polarbeam.dev` redirects 301 to the apex  |
| TLS               | Always Use HTTPS on, minimum TLS 1.2, HSTS already sent by the site    |
| Inbound email     | Cloudflare Email Routing enabled; `hello@polarbeam.dev` forwards       |
| Outbound email    | Brevo sender domain authenticated; `hello@polarbeam.dev` sender active |
| Contact form      | `/api/contact` Pages Function, Brevo transactional send, honeypot      |
| DMARC             | One record at `_dmarc`, `p=none`, aggregate reports to Brevo           |
| Analytics         | Cloudflare Web Analytics automatic setup disabled; no beacon is served |
| Caching           | Zone Browser Cache TTL 0; CSS and JS revalidate after every deploy     |

The destination inbox for Email Routing is the account owner's mailbox. It is
already verified. The catch-all rule is intentionally disabled; mail to an
address without a rule is rejected rather than forwarded.

## Only the account owner can do these

### 1. Confirm inbound forwarding

Send a message from an unrelated mailbox to `hello@polarbeam.dev`. Confirm it
arrives at the verified destination inbox and that the sender/recipient headers
look correct. Reply to it to confirm the reply path.

**Status:** confirmed on 2026-12-14. The test enquiry reached the verified
inbox through `hello@polarbeam.dev`. A reply-path test is still optional.

### 2. Confirm outbound authentication

Send one test through the live form (or a Brevo test email), then open the
received message in Gmail and choose **Show original**. Confirm:

- `SPF: PASS` with `spf.brevo.com` or a Brevo bounce domain
- `DKIM: PASS` with `polarbeam.dev`
- `DMARC: PASS`
- The visible From address is `hello@polarbeam.dev`

**Status:** confirmed on 2026-12-14. SPF, DKIM, and DMARC all passed, and the
sender displayed as Polarbeam Studio.

If any check fails, stop and inspect the Brevo domain's DNS records before
sending more mail.

### 3. Keep the Brevo API reachable

Brevo's authorized-IP blocking must stay **Deactivated** for API keys. The
contact form runs on Cloudflare's shared egress addresses, which are not fixed,
so an allowlist will break submissions whenever Cloudflare changes addresses.

- Do not click **Authorize IP addresses** on the Brevo security page; that
  re-activates blocking for every other address.
- If Brevo later re-activates blocking automatically, deactivate it again at
  <https://app.brevo.com/security/authorised_ips>.
- If the key is ever leaked, rotate it in Brevo and update the Pages secret.

### 4. Replace the form key when a transactional key exists

The Pages secret currently uses the account's `BREVO_API_KEY`. Once a
transactional-email-only key exists, add it as `BREVO_FORM_API_KEY` in the Pages
project. The function prefers `BREVO_FORM_API_KEY` and falls back to
`BREVO_API_KEY`, so no code change is needed. Remove the old secret only after
the new one is confirmed working.

### 5. Tighten DMARC after a clean period

The DMARC record starts at `p=none` so nothing is rejected during setup. After
two to four weeks of clean SPF/DKIM results, change it to `p=quarantine`, then
`p=reject`. Keep exactly one DMARC record.

Do **not** add Brevo's SPF include by editing the Email Routing record in place;
Cloudflare locks it and deletes managed records if routing is disabled. Brevo
authenticates this domain with DKIM, so the single Cloudflare SPF record is
sufficient. If SPF must change later, unlock the record in **Email Service →
Email Routing → Settings** first.

### 6. Optional: Search Console

Add `polarbeam.dev` as a domain property, verify with the DNS TXT record Google
provides, and submit `https://polarbeam.dev/sitemap.xml`. This is optional and
was not part of the automated setup.

### 7. Account hygiene

- Enable two-factor authentication on GitHub, Cloudflare, and Brevo.
- Keep the local backup
  `/Users/yashverma/polarbeam-backup-2026-12-13-1854.zip` until the site has
  been live for at least a week.
- Review the open Dependabot pull requests and merge or close them deliberately.
- Rotate `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and `BREVO_API_KEY` if
  this machine or the repository is ever handed to someone else.
- Never commit `.env` files or secrets. The only copies live in GitHub Actions
  secrets and Cloudflare Pages project secrets.

## What not to do

- Do not add Google Workspace MX records or a Google SPF include.
- Do not create a second SPF record at the apex.
- Do not re-enable Brevo authorized-IP blocking while the form is live.
- Do not enable HSTS preload; the site already sends HSTS, and preload is hard
  to undo.
- Do not delete the Cloudflare Email Routing MX records while routing is
  enabled.
- Do not re-enable Cloudflare Web Analytics automatic setup; the site promises
  no analytics or ad trackers.
- Do not raise the zone Browser Cache TTL above 0 while CSS and JS are
  unhashed; deploys would be hidden behind stale edge cache.
