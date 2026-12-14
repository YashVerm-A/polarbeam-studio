# Deployment log

All timestamps are UTC. No credentials, tokens, private keys, or personal
addresses are recorded here.

## 2026-12-14

| Time     | Resource          | Action                                                                                  | Result  |
| -------- | ----------------- | --------------------------------------------------------------------------------------- | ------- |
| 05:15:00 | Local workstation | Checked git, Node, npm, gh, jq, curl, npx, and wrangler versions.                       | Pass    |
| 05:15:00 | Environment       | Checked required variables are set without printing values.                             | Pass    |
| 05:15:00 | GitHub            | Checked account and token scopes.                                                       | Pass    |
| 05:15:00 | Cloudflare        | Verified API token and looked up `polarbeam.dev`.                                       | Pass    |
| 05:15:00 | GitHub            | Confirmed the old `northbeam-studio` repository is absent.                              | Pass    |
| 05:15:00 | Cloudflare DNS    | Listed MX records for `polarbeam.dev`.                                                  | None    |
| 05:15:00 | Brevo             | Account API check blocked by the authorized-IP control.                                 | Blocked |
| 05:22:00 | Brevo             | Re-checked account after the account owner allowed the IP.                              | Pass    |
| 05:22:00 | Local repository  | Ran `npm ci` and `npm run check`.                                                       | Pass    |
| 05:22:00 | Local repository  | Scanned tracked files and all commits for secret patterns.                              | Pass    |
| 05:22:00 | Local repository  | Confirmed branch `main`, no remote, and no real env/key files.                          | Pass    |
| 05:22:00 | Local repository  | Moved the archived rebuild plan under `docs/`.                                          | Done    |
| 05:23:00 | GitHub repository | Created public `YashVerm-A/polarbeam-studio` with no initial files.                     | Created |
| 05:23:00 | GitHub repository | Added `origin` and pushed `main` without force.                                         | Pushed  |
| 05:23:00 | GitHub branch     | Verified remote HEAD equals local HEAD.                                                 | Match   |
| 05:24:00 | GitHub repository | Enabled automatic deletion of merged branches.                                          | Enabled |
| 05:24:00 | GitHub security   | Enabled Dependabot alerts and security updates.                                         | Enabled |
| 05:24:00 | GitHub security   | Confirmed secret scanning and push protection are enabled.                              | Enabled |
| 05:24:00 | GitHub Actions    | CI run completed successfully.                                                          | Pass    |
| 05:24:00 | GitHub Actions    | Secret scanning failed on the repository's initial commit range.                        | Failed  |
| 05:25:00 | GitHub Actions    | Replaced the secret scan with pinned, checksum-verified Gitleaks CLI over full history. | Updated |
| 05:25:30 | GitHub Actions    | Full-history secret scan passed with Gitleaks 8.30.1.                                   | Pass    |
| 05:30:00 | GitHub branch     | Protected `main`: required `check`, strict checks, no force pushes or deletions.        | Enabled |
| 05:40:43 | Cloudflare Pages  | Created `polarbeam-studio` (Direct Upload, production branch `main`).                   | Created |
| 05:40:43 | Cloudflare Pages  | Used a one-time `--force` for project creation only; no later command used it.          | Noted   |
| 05:41:00 | GitHub Actions    | Added `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as repository secrets.         | Set     |
| 05:47:36 | GitHub Actions    | First Deploy workflow succeeded for `27a7963`; deployment `decc21ce`.                   | Pass    |
| 05:50:00 | Cloudflare Pages  | Verified Pages URL and apex return 200; `www` returned 301 to the apex.                 | Pass    |
| 05:52:00 | Cloudflare DNS    | Created proxied apex and `www` CNAMEs and attached both custom domains.                 | Created |
| 05:55:00 | Cloudflare Rules  | Added one `www` to apex 301 rule (`polarbeam_www_to_apex`).                             | Created |
| 05:56:00 | Cloudflare TLS    | Enabled Always Use HTTPS and set minimum TLS 1.2.                                       | Enabled |
| 06:05:00 | Cloudflare Email  | Enabled Email Routing; Cloudflare MX and SPF records present.                           | Enabled |
| 06:06:00 | Cloudflare Email  | Verified destination; enabled `hello@` forward; left catch-all drop disabled.           | Enabled |
| 06:20:00 | Brevo             | Created sender domain `polarbeam.dev`; added DKIM, verification TXT, and DMARC records. | Created |
| 06:25:00 | Brevo             | Domain verified and authenticated; `hello@polarbeam.dev` sender active.                 | Pass    |
| 07:00:00 | Cloudflare DNS    | Confirmed no Google MX/SPF; one SPF, one DMARC, and two Brevo DKIM CNAMEs.              | Pass    |
| 07:30:00 | Repository        | Implemented `/api/contact` with origin check, honeypot, limits, and rate limit.         | Done    |
| 07:30:00 | Repository        | Updated form copy, README, docs, and module-aware Functions lint/typecheck.             | Done    |
| 08:05:00 | Cloudflare Pages  | Added production `BREVO_API_KEY` secret; `BREVO_FORM_API_KEY` was not available.        | Set     |
| 08:10:29 | GitHub Actions    | CI, secret scanning, and Lighthouse passed for `4b275f6`.                               | Pass    |
| 08:10:49 | GitHub Actions    | Deploy succeeded for `4b275f6`; deployment `137ff1ca` includes `/api/contact`.          | Pass    |
| 08:11:30 | Live endpoint     | `GET` 404; missing/bad Origin 403; invalid payload 422.                                 | Pass    |
| 08:20:00 | Live site         | Cloudflare Web Analytics auto-injected a beacon; owner disabled automatic setup.        | Fixed   |
| 08:49:36 | Repository        | Fixed `[hidden]` override in `styles.css`; commit `38e62f8`.                            | Fixed   |
| 08:50:06 | GitHub Actions    | Deploy succeeded for `38e62f8`; deployment `47d11bc7`.                                  | Pass    |
| 08:51:51 | Repository        | Changed CSS/JS caching to `must-revalidate`; commit `cbc0236`.                          | Fixed   |
| 08:52:14 | GitHub Actions    | CI, secret scanning, Lighthouse, and Deploy passed for `cbc0236`.                       | Pass    |
| 08:53:00 | Cloudflare Cache  | Set zone Browser Cache TTL to 0 so `_headers` policy is respected.                      | Updated |
| 08:55:00 | Live form         | Sent one labelled test enquiry through `/api/contact`; Brevo accepted it (HTTP 200).    | Sent    |
| 08:56:00 | Live endpoint     | Non-JSON 415; invalid JSON 400; honeypot returned 200 without sending.                  | Pass    |
| 08:57:00 | Live assets       | `[hidden]` and revalidate headers live; `www` TLS valid and 301 preserves path/query.   | Pass    |
| 16:28:00 | Email auth        | Owner confirmed the test message arrived; SPF, DKIM, and DMARC all passed.              | Pass    |
| 16:40:00 | Repository        | Corrected README deploy notes to match the Direct Upload workflow.                      | Fixed   |
