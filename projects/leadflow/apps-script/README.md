# LeadFlow → Google Sheets

A small, zero-cost backend for the LeadFlow demo. It accepts a form POST, writes one row to Google Sheets and emails the owner.

## Files

- `Code.gs` — the complete Apps Script backend.
- `../index.html` — the front-end demo (simulated, no network calls).

## Setup

1. Create a Google Sheet.
2. Add a tab named `Leads` (or change `CONFIG.SHEET_NAME` in the script).
3. In the Sheet, open **Extensions → Apps Script**.
4. Replace the default code with `Code.gs`.
5. Set `CONFIG.NOTIFY_EMAIL` to the address that should receive alerts.
6. Click **Deploy → New deployment → Web app**.
   - **Execute as:** Me
   - **Who has access:** Anyone
7. Copy the web app URL.
8. Send your form to that URL.

On the first submission the script creates the header row and freezes it.

## Expected payload

The front-end sends these fields:

| Field     | Required | Example                    |
| --------- | -------- | -------------------------- |
| `name`    | yes      | `Ananya Rao`               |
| `email`   | yes      | `ananya@example.com`       |
| `company` | no       | `Rao Architects`           |
| `budget`  | no       | `₹15k–20k`                 |
| `message` | no       | `Need a portfolio site...` |

JSON:

```json
{
  "name": "Ananya Rao",
  "email": "ananya@example.com",
  "company": "Rao Architects",
  "budget": "₹15k–20k",
  "message": "Need a portfolio site plus enquiry tracking."
}
```

The script also accepts a normal form-encoded POST (`e.parameter`), which is useful when a browser form submits directly.

## Routing

| Budget       | Queue   | SLA      |
| ------------ | ------- | -------- |
| `₹20k–25k`   | Founder | 15 min   |
| `₹15k–20k`   | Studio  | 1 hour   |
| `₹10k–15k`   | Sales   | 4 hours  |
| `Under ₹10k` | Nurture | 48 hours |

Edit `routeFor()` to match your own rules.

## Client-side notes

Apps Script web apps do not set CORS response headers. From another origin:

- A normal HTML `<form>` POST works, because the browser navigates rather than reading a response.
- A `fetch` with a JSON body can be blocked by preflight. If you only need the row written, use a form-encoded body with `mode: 'no-cors'` and do not rely on reading the response:

```js
fetch(WEB_APP_URL, {
  method: "POST",
  mode: "no-cors",
  body: new URLSearchParams({
    name: "Ananya Rao",
    email: "ananya@example.com",
    company: "Rao Architects",
    budget: "₹15k–20k",
    message: "Need a portfolio site plus enquiry tracking.",
  }),
});
```

Verify the result in the Sheet. If you need a readable JSON response in the browser, put a tiny proxy in front of Apps Script (Cloudflare Worker, Netlify function, etc.) or use a server-side form handler.

## Cost and limits

- Google Apps Script and Google Sheets are free for normal studio volumes.
- `MailApp.sendEmail` has a daily recipient quota on consumer accounts. Check Google's current Apps Script quotas before promising a volume.
- No card is required for the core form → sheet → email flow.
- This code is a working reference, not a hardened multi-tenant service. Add spam protection, rate limiting, and a privacy note before using it on a public site.
