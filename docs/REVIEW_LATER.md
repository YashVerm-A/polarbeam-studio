# Review later

Files and decisions that were kept instead of deleted because they may still be
useful. Revisit before launch.

## Kept, not yet decided

- `slotwise/.env.example` — keeps a `WHATSAPP_VERIFY_TOKEN` example value.
  Replace with `replace-me` before sharing publicly (done). Decide whether to
  keep the file at all.
- `slotwise/PLANK.md`, `slotwise/README.md`, `slotwise/DEMO_SCRIPT.md`,
  `slotwise/PRICING_IDEAS.md` — SlotWise documentation referencing the old
  repository name in places. Update to `polarbeam-studio` when you revisit
  SlotWise docs.
- `python/cutout-service/README.md` — mentions `ALLOWED_ORIGINS=https://polarbeam.dev`
  (already updated). Still references PolarBeam Studio by name in links; fine.
- `render.yaml` — SlotWise Render blueprint at repo root. Keep if you use Render
  for SlotWise; remove if not.
- `docs/case-studies.md` — longer case-study notes. Review for old URLs.

## Not deleted (uncertain)

- `assets/shots/` — six demo screenshots used by case studies. Kept (used).
- `python/` — CutOut and ReplyIQ service examples with download links from the
  site. Kept (used by case studies).
- `aws/` — PixelPress SAM blueprint. Kept (used by case study download).

## Decisions needed from you

- License: none chosen. README states "All rights reserved." Add a LICENSE file
  if you want another licence.
- WhatsApp number `+91 81276 79906` is personal contact data. Confirm you want
  it public.
- Form provider: the enquiry form is browser-only (no endpoint). If you add
  Web3Forms/Formspree later, set `VITE_FORM_ENDPOINT` and update the footer
  wording ("No trackers" becomes inaccurate).
- Delete vs. archive the old repository.
- Email provider: Google Workspace (recommended) vs. Brevo/SMTP vs. temporary
  Cloudflare Email Routing + Gmail Send-as.
