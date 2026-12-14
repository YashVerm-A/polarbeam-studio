# Polarbeam Studio — clean hosting rebuild plan (archive)

> This is the archived plan for the initial clean rebuild. Some assumptions here
> were superseded by the production setup (serverless contact form, GitHub
> Actions direct upload, Cloudflare Email Routing, and Brevo). Current operations
> are recorded in `docs/DEPLOYMENT_LOG.md`.

## Snapshot before changes

- Repository: `/Users/yashverma/demo-lab`
- Existing branch: `main`, 23 commits, no tags
- Existing remote: the old GitHub Pages repository (not the new `polarbeam-studio` repository)
- Existing deployment: one GitHub Pages workflow plus a Render blueprint for the SlotWise subproject
- Site type: hand-built static multi-page HTML/CSS/JS site. There was **no root `package.json`, Vite config, or build step** in the original tree.
- SlotWise: a separate Next.js/PostgreSQL application under `slotwise/`; its public case study is part of the static site.

## Backup (completed)

Full backup, including `.git` and local dependencies:

`/Users/yashverma/polarbeam-backup-2026-12-13-1854.zip`

Integrity checked with `unzip -t` (no errors). Restore into a fresh directory:

```bash
mkdir -p /Users/yashverma/polarbeam-restore
unzip /Users/yashverma/polarbeam-backup-2026-12-13-1854.zip -d /Users/yashverma/polarbeam-restore
```

## Git history (completed)

Old `.git` removed and replaced with `git init -b main`. First commit:

`f23a9a9 chore: initial commit for Polbeam Studio` (249 files)

Working tree clean. No remote yet — the new `polarbeam-studio` repository must be created on GitHub and added as `origin`.

## Assumptions

1. **The site is static, not a Vite SPA.** I will keep the existing design and pages. I will add a deterministic static build that writes `dist/`, use Vite only as the local development server, and use the Cloudflare Pages “Vite” preset with the custom build command. This avoids rewriting working demos.
2. **Display name:** `Polarbeam Studio` (the spelling in the latest brief). The short wordmark name is `Polarbeam`.
3. **Public identity:** `https://polarbeam.dev`, `hello@polarbeam.dev`, and the existing public WhatsApp number. The number will be flagged for a final decision because it is personal contact data.
4. **One source of truth:** `site.config.mjs` holds the studio name, domain, email, WhatsApp details, founder, location, and repository URL. Public pages use `{{TOKEN}}` placeholders replaced by the build and the dev server.
5. **SlotWise stays a real subproject.** Its source remains under `slotwise/` with generated dependencies, build output, local databases, and env files removed. The static site build does not include it. It keeps its own pnpm lockfile because it is a separate application.
6. **No third-party contact form.** The existing form composes a WhatsApp or email message in the browser. No endpoint, tracker, cookie, or analytics will be added. The “zero servers and zero trackers” claim remains true for the static site.
7. **No license is chosen.** The repository will say “All rights reserved.” A license remains a user decision.
8. **No remote push.** The new GitHub repository does not exist yet. I will not create it, push to the old repository, or call destructive APIs. I will print the exact commands.
9. **Node/npm:** Node 22 and npm. Cloudflare Pages will use `NODE_VERSION=22`.
10. **Uncertain files are not deleted silently.** Anything not clearly unused goes into `docs/REVIEW_LATER.md`.

## Phase 0 — backup, clean-out, rebrand, fresh history

### Remove only after listing

- `_site/` — stale generated output from the old deployment
- `docs/superpowers/` — old internal plans, not used by the site
- `docs/screenshots/` — old source screenshots, not referenced by the site
- `models-tmp/` — empty scratch directory
- `slotwise/node_modules/`, `slotwise/.next/`, `slotwise/test-results/`, `slotwise/tsconfig.tsbuildinfo` — generated
- `slotwise/.env`, `slotwise/.env.local` — local secrets; removed after scan. The example file is sanitized.
- `slotwise/prisma/dev.db` — local database, if present
- `.nojekyll` — GitHub Pages-only marker
- `.github/workflows/pages.yml` — replaced by CI for Cloudflare Pages
- Root `robots.txt` and `sitemap.xml` — moved into the generated/public flow
- `dist/` if present — generated

### Keep

- All public pages, demos, screenshots, case studies, `python/` and `aws/` downloads
- `slotwise/` source, docs, Prisma schema, Docker/Render files (generated folders removed)
- `docs/case-studies.md`
- Brand mark, favicon source, OG card source

### Rebrand and migrate

- `PolarBeam` → `Polarbeam`
- Old GitHub Pages URLs → `https://polarbeam.dev`
- Old email → `hello@polarbeam.dev`
- Old planned domain `polarbeam.studio` → `polarbeam.dev`
- Old repository URL → `https://github.com/YashVerm-A/polarbeam-studio`
- Old repo links inside the SlotWise case study → new repository paths
- Public pages and public JS/CSS use config tokens.

### Fresh history

After the backup is verified, the tree is clean, and the secret scan is clean:

```bash
rm -rf .git
git init -b main
```

First commit: `chore: initial commit for Polarbeam Studio`.

## Phase 1 — build and audit

- Add `package.json`, `package-lock.json`, `.nvmrc`, `site.config.mjs`.
- Add `scripts/build.mjs`, `scripts/tokens.mjs`, `scripts/preview.mjs`, `scripts/check-js.mjs`, `scripts/check-links.mjs`, `scripts/check-secrets.mjs`.
- Add `vite.config.mjs` for local dev with token replacement.
- Build to `dist/`; generate `sitemap.xml`; verify all assets and internal links.
- Remove localhost references from production output.
- Ensure every image has `alt`.
- Run `npm ci`, lint, syntax check, build, link check.

## Phase 2 — repository hygiene

- `.gitignore`, `.gitattributes`, `.editorconfig`
- Prettier and ESLint configs
- README, SECURITY, CONTRIBUTING, CODEOWNERS, issue templates, PR template
- No LICENSE file; README states All rights reserved
- `docs/MANUAL_STEPS.md`, `docs/REVIEW_LATER.md`

## Phase 3 — CI and quality automation

- `ci.yml`: npm ci, lint, syntax check, format check, build, links, artifact
- `gitleaks.yml`: secret scanning on pushes and pull requests
- `lighthouse.yml`: accessibility/SEO budgets, performance warning
- `dependabot.yml`: weekly npm and GitHub Actions updates, grouped, max 5 PRs
- Document GitHub secret scanning and push protection

## Phase 4 — Cloudflare Pages

- `public/_headers` with a tested CSP and security headers
- `public/robots.txt`, generated sitemap, 404 page
- No `_redirects` because there is no client-side routing
- No wrangler deploy workflow; Cloudflare Pages Git integration
- Document exact build settings and environment variable

## Phase 5 — SEO and discoverability

- Per-page title, description, canonical, OG and Twitter cards
- One 1200×630 OG image
- Favicon set and web manifest
- JSON-LD for the studio with name, URL, email, logo; no invented data
- No analytics or third-party scripts
- Verify no cookies or trackers

## Phase 6 — contact form

- Keep the existing browser-only form; no endpoint required
- Honeypot not needed because nothing is submitted to a server
- If a hosted form is added later, update the footer claim and document it

## Phase 7 — new repository and manual steps

- Check whether `YashVerm-A/polarbeam-studio` exists and whether git is authenticated.
- If it exists and auth works, add `origin` and push normally. Never force-push.
- If not, stop and print the exact create/add/push commands.
- `docs/MANUAL_STEPS.md` covers the old repository, Cloudflare cleanup, GitHub security settings, Pages, custom domains, email, Search Console, profiles, and post-launch checks.

## Verification gate

```bash
npm ci
npm run check
npm run preview
```

Also verified:

- Internal links and anchors
- Secret scan
- No `northbeam` references outside the two deliberate documentation files
- CSP console check on the built site
- Mobile and desktop smoke test
- `git status` clean and commit history present
