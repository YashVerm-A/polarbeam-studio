# Security policy

## Supported versions

Only the current `main` branch of this repository is supported. Older commits
are not patched.

## Reporting a vulnerability

Please email details to **hello@polarbeam.dev**. Do not open a public GitHub
issue for security vulnerabilities.

## What to expect

- We will acknowledge your report within 5 business days.
- We will investigate and keep you informed of progress.
- If the report is valid, we will fix it and credit you unless you ask to
  remain anonymous.

## Scope

This repository is a static frontend studio site plus a separate SlotWise
demo application. In scope:

- The static site under `projects/`, `index.html`, `services.html`, `404.html`
- The enquiry form composer under `contact.js`
- SlotWise under `slotwise/`

Out of scope:

- Third-party services linked from the site (GitHub, LinkedIn, Render,
  Google Fonts)
- The SlotWise demo when run with a live payment provider or real LLM provider
  with mock mode disabled

## Safe handling

- Do not share credentials, API keys, or personal data in issues or pull
  requests.
- This repository contains no secrets. If you find one, rotate it immediately
  and report it through the email above.
