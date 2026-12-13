# Manual steps (only you can do these)

This repository is ready to push, but several steps require your GitHub and
Cloudflare accounts. Do them in order.

## 1. Create and push the new GitHub repository

1. Go to https://github.com/new
2. Repository name: `polarbeam-studio`
3. Do **not** initialize with README, .gitignore, or license (empty repo).
4. Create repository.
5. In this project folder, run:

```bash
git remote add origin https://github.com/YashVerm-A/polarbeam-studio.git
git push -u origin main
```

If git is not authenticated, run `gh auth login` first, or use GitHub Desktop.

**Never** push to the old repository `YashVerm-A/northbeam-studio`.

## 2. Retire the old repository (after you confirm the new repo has everything)

Option A — archive (recommended):

1. Go to the old repository `YashVerm-A/northbeam-studio`.
2. Settings → General → Rename to `northbeam-studio-archive`.
3. Make it Private (Settings → General → Danger Zone → Change visibility).
4. Archive this repository (Settings → General → Danger Zone → Archive this repository).

Option B — delete (only once you are certain you do not need it):

1. Settings → General → Danger Zone → Delete this repository.

Keep the local backup zip (`/Users/yashverma/polarbeam-backup-2026-12-13-1854.zip`)
until the new site has been live for at least a week.

## 3. Clean up Cloudflare

1. Open Workers & Pages in Cloudflare.
2. Check whether an old Pages project (Northbeam repo or a pages.dev link)
   exists. If it is not attached to `polarbeam.dev`, delete it or disconnect its
   Git repo.
3. Remove any old DNS records, custom domains, redirects, and Email Routing
   addresses that point to `northbeam.studio`, `yashverm-a.github.io`, or old
   names.

## 4. GitHub repository settings (new repo)

1. Settings → Code security and analysis:
   - Enable Dependabot alerts.
   - Enable secret scanning.
   - Enable push protection.
2. Settings → Branches → Add branch protection rule for `main`:
   - Require a pull request before merging.
   - Require status checks to pass (CI).
   - Do not allow force pushes.
   - Do not allow deletions.
   - Auto-merge: enabled (optional).
3. Settings → General → Auto-merge and branch deletion:
   - Enable "Automatically delete head branches".
4. Your personal account: enable two-factor authentication (2FA).

## 5. Cloudflare Pages

1. Workers & Pages → Create → Pages → Connect to Git.
2. Select `YashVerm-A/polarbeam-studio`.
3. Beginner setup → exact build settings:
   - Framework preset: Vite
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variable: `NODE_VERSION = 22`
   - Production branch: `main`
4. Save and deploy.

## 6. Custom domains

1. Workers & Pages → your project → Custom domains → Add a domain.
2. Add `polarbeam.dev` and `www.polarbeam.dev`.
3. Set up a redirect: `www.polarbeam.dev` → `polarbeam.dev` (apex).
4. Cloudflare will issue the HTTPS certificate. `.dev` is HSTS-preloaded, so
   only HTTPS works — that is correct.
5. Wait for the DNS check to pass, then confirm `https://polarbeam.dev` loads.

## 7. Email: hello@polarbeam.dev

Recommended: Google Workspace, with `hello@polarbeam.dev` as the primary user
(display name "Yash Verma — Polarbeam Studio").

DNS records in Cloudflare:

| Type | Name                | Value                                              | Priority |
| ---- | ------------------- | -------------------------------------------------- | -------- |
| MX   | `@`                 | `smtp.google.com`                                  | `1`      |
| TXT  | `@`                 | `v=spf1 include:_spf.google.com ~all`              | —        |
| TXT  | `google._domainkey` | DKIM value from Workspace Admin                    | —        |
| TXT  | `_dmarc`            | `v=DMARC1; p=none; rua=mailto:hello@polarbeam.dev` | —        |

- Get the DKIM value from: Google Admin → Apps → Google Workspace → Gmail →
  Authenticate email.
- Start with `p=none`, move to `p=quarantine` after a couple of weeks of clean
  mail.
- Sign in to Gmail with `hello@polarbeam.dev`, add it to the Gmail mobile app,
  set the signature, and create labels `Leads`, `Active clients`, `Invoices`.

If you prefer a sending provider such as Brevo instead of Workspace, use only
**one** SPF record per domain and add Brevo's SPF include to the existing
Google SPF (or vice versa). Cloudflare Email Routing is optional for inbound
forwarding only — do not run it together with Google Workspace MX records.

## 8. Google Search Console

1. Go to Google Search Console.
2. Add `polarbeam.dev` as a domain property.
3. Verify by DNS TXT (Cloudflare).
4. Submit `https://polarbeam.dev/sitemap.xml`.
5. If the old `yashverm-a.github.io/northbeam-studio` URLs were indexed, you
   may request removal there.

## 9. Update your public profiles

- LinkedIn: website and contact info
- GitHub profile: bio, website, repository
- Upwork / Fiverr: website and email
- Gmail signature:

```
Yash Verma
Founder, Polarbeam Studio
Intelligent software, built to work.

https://polarbeam.dev
WhatsApp: +91 81276 79906
hello@polarbeam.dev
```

## 10. Post-launch checks

- [ ] HTTPS lock on `https://polarbeam.dev`
- [ ] `www.polarbeam.dev` redirects to the apex
- [ ] Mobile view works
- [ ] Social preview (OG image) looks right
- [ ] Test email in and out at `hello@polarbeam.dev`
- [ ] SPF/DKIM/DMARC pass (Show original in Gmail)
- [ ] Lighthouse: accessibility, SEO, best practices ≥ 90
- [ ] All key pages return 200
