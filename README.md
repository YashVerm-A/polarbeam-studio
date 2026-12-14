# Polarbeam Studio

The public site and demo lab for **Polarbeam Studio**, the freelance software
practice of Yash Verma. Seven working projects: four business tools, two image
pipelines, and one full-stack SaaS. Six are zero-cost static demos that run in
the browser and keep their data on the visitor's device. The seventh,
**SlotWise**, is a multi-tenant booking platform with PostgreSQL and a real test
suite.

**Live site:** <https://polarbeam.dev>

**Services and pricing:** <https://polarbeam.dev/services.html>

| #   | Project                                             | What it proves                                                       | Service it sells                               |
| --- | --------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------- |
| 01  | [NexaCRM](projects/nexacrm/overview.html)           | Pipeline CRUD, kanban, notes, CSV in a single static page            | Custom CRM builds, pipeline setup              |
| 02  | [Aster Dental](projects/aster-dental/overview.html) | Conversion-focused local site with WhatsApp booking                  | Business websites, landing pages, local SEO    |
| 03  | [LeadFlow](projects/leadflow/overview.html)         | Visible automation with a real Apps Script deploy path               | Lead automation, form-to-CRM workflows         |
| 04  | [ReplyIQ](projects/replyiq/overview.html)           | Offline AI-style drafting plus optional live Gemini                  | AI integrations, review and support automation |
| 05  | [PixelPress](projects/pixelpress/overview.html)     | In-browser image optimization and an AWS serverless blueprint        | Image pipelines, performance, AWS builds       |
| 06  | [CutOut](projects/cutout/overview.html)             | Real U²-Netp segmentation in WebAssembly, plus a FastAPI service     | On-device ML, image APIs, computer vision      |
| 07  | [SlotWise](projects/slotwise/)                      | Multi-tenant booking, Hinglish AI, UPI deposits, WhatsApp automation | Booking platforms, SaaS builds, AI support     |

The demos live at `projects/<slug>/`; the six static case studies live at
`projects/<slug>/overview.html`. The longer case-study notes live in
`docs/case-studies.md`.

## Assumptions

- **Stack:** Node 22, npm, Vite (dev server only), plain HTML/CSS/JS for the
  static site, Next.js + Prisma + PostgreSQL for SlotWise.
- **Identity:** `Polarbeam Studio`, `https://polarbeam.dev`,
  `hello@polarbeam.dev`, WhatsApp `+91 81276 79906`. All of these live in one
  place: `site.config.mjs`.
- **Deployment:** Cloudflare Pages Direct Upload through GitHub Actions and
  Wrangler. CI runs first; a successful `main` build deploys `dist/` plus the
  `functions/` directory. No analytics or ad trackers.
- **Contact:** the enquiry form posts to `/api/contact`, a Cloudflare Pages
  Function that sends the enquiry through Brevo. WhatsApp and email remain
  available as fallbacks. The only required secret is `BREVO_API_KEY`; an
  optional `CONTACT_TO_EMAIL` overrides the default recipient.
  `BREVO_FORM_API_KEY` is preferred when a transactional-only key exists.
- **License:** Copyright © 2026 Yash Verma. All rights reserved. No open-source
  licence is granted; do not reuse the code or brand assets without permission.

## Local setup

```bash
# 1. Install dependencies
npm ci

# 2. Lint, typecheck, format check, secret scan, build, and link check
npm run check

# 3. Build the static site
npm run build

# 4. Preview the built output locally
npm run preview   # http://127.0.0.1:4173
```

There is nothing to install for the six static demos; they run from `dist/`
with any static file server.

SlotWise is a separate Next.js app under `slotwise/`:

```bash
cd slotwise
pnpm install
pnpm dev        # http://localhost:3100
pnpm test:all
```

## Scripts

| Script                  | What it does                                            |
| ----------------------- | ------------------------------------------------------- |
| `npm run dev`           | Start the Vite dev server on port 4173                  |
| `npm run build`         | Build the static site into `dist/`                      |
| `npm run preview`       | Serve `dist/` locally on port 4173                      |
| `npm run lint`          | Run ESLint                                              |
| `npm run format`        | Format with Prettier                                    |
| `npm run format:check`  | Check Prettier formatting                               |
| `npm run typecheck`     | Syntax-check JavaScript and JSON                        |
| `npm run check:links`   | Verify internal links and anchors in `dist/`            |
| `npm run check:secrets` | Scan tracked files for secret patterns                  |
| `npm run check`         | Run lint + typecheck + format + secrets + build + links |

## Project structure

```
polarbeam-studio/
├── index.html              # Studio hub
├── services.html           # Services, pricing, enquiry form
├── 404.html                # Branded fallback
├── styles.css              # Shared styles
├── services.css            # Services page styles
├── app.js                  # Navigation + year
├── contact.js              # Enquiry form submit + WhatsApp/email fallback
├── functions/api/contact.js # Pages Function: validates and sends via Brevo
├── site.config.mjs         # ONE source of truth: name, domain, email, WhatsApp
├── vite.config.mjs         # Vite dev server
├── .github/workflows/      # CI, secret scan, Lighthouse, deploy
├── scripts/                # Build, token replacement, checks
├── public/                 # Copied verbatim into dist/
│   ├── _headers            # CSP + security headers
│   ├── robots.txt
│   ├── site.webmanifest
│   └── favicon (via assets/)
├── assets/                 # Brand, OG image, demo screenshots
├── projects/               # Six demos + case studies + SlotWise case study
├── python/                 # CutOut + ReplyIQ service examples
├── aws/                    # PixelPress SAM blueprint
├── slotwise/               # SlotWise Next.js app (separate application)
├── docs/                   # Case-study notes, manual steps, review list
└── dist/                   # Built output (gitignored)
```

## Editing content

- **Studio name, domain, email, WhatsApp, founder, repo URL:** edit
  `site.config.mjs`, then `npm run build`.
- **Page copy:** edit the HTML files directly. The build replaces `{{TOKEN}}`
  placeholders from `site.config.mjs`.
- **Styles:** `styles.css` (shared) and `services.css` (services page).
- **Case studies:** `projects/<slug>/overview.html` plus
  `docs/case-studies.md`.
- **SlotWise app:** `slotwise/` — separate Next.js application.

## Deploy

Production deploys run from GitHub Actions. Cloudflare Pages is a Direct
Upload project; there is no Pages Git integration.

1. Every push to `main` runs the **CI** workflow: lint, typecheck, format,
   secret scan, build, and internal-link checks.
2. When CI succeeds, the **Deploy** workflow checks out that exact commit,
   builds with `.nvmrc`, and runs
   `wrangler pages deploy dist --project-name=polarbeam-studio --branch=main`.
   Uploading from the repo root also publishes `functions/`.
3. A failed CI run never deploys, and `concurrency` serializes production
   deploys.

Required GitHub Actions secrets are `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID`. The Pages project also needs `BREVO_API_KEY` (or a
transactional-only `BREVO_FORM_API_KEY`) for the contact form; optionally set
`CONTACT_TO_EMAIL`.

The one-time setup is already complete: the `polarbeam-studio` Pages project,
both custom domains, a single `www` to apex 301 rule, and TLS. To rebuild it
elsewhere, create the Pages project, add the secrets, attach `polarbeam.dev`
and `www.polarbeam.dev`, add the redirect rule, and turn on Always Use HTTPS.

See `docs/MANUAL_STEPS.md` for owner-only checks: mailbox authentication,
DMARC tightening, Brevo key rotation, and the optional Search Console setup.

## Changing the studio identity

All public identity values are in `site.config.mjs`. Change them there, run
`npm run build`, and the new name, domain, email, and WhatsApp number appear
everywhere — page titles, canonical URLs, Open Graph tags, JSON-LD, the enquiry
form, footers, and case-study links. Nothing else needs editing.

## Troubleshooting

- **`npm run check` fails on links:** the link checker runs against `dist/`,
  so run `npm run build` first.
- **Preview shows old content:** `npm run build` rebuilds `dist/` from scratch.
- **CSP blocks something:** update `public/_headers` before adding any external
  script, font origin, or connect endpoint.
- **SlotWise won't start:** it needs Docker Desktop and PostgreSQL; see
  `slotwise/README.md`.
