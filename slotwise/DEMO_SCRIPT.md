# SlotWise — 2-minute demo script

**Audience:** salon/clinic owner, agency partner, or hiring manager.
**Goal:** show a real booking, the risk signal, the AI assistant, and the money view — not a slide deck.

## Before the call

- `docker compose up --build` is running.
- Open these tabs in advance:
  1. `http://localhost:3100/b/demo-salon` (public booking)
  2. `http://localhost:3100/b/demo-salon` with the chat widget open (AI)
  3. `http://localhost:3100/login` (owner)
  4. `http://localhost:3100/dashboard/bookings` (after login)
- Sign in once to confirm `owner@demo-salon.test / demo1234` works.
- Optional: run `pnpm db:seed` for a clean data set. It rebuilds only the two demo tenants.

---

## 0:00–0:15 — The problem

> “An Indian salon loses money in three places: no-shows, staff time spent confirming appointments, and unanswered booking enquiries after hours. SlotWise fixes all three from one booking page and an owner dashboard.”

Show the public page. Point out the business name, services and “Live availability”.

## 0:15–0:45 — Book like a customer

1. Choose **Signature haircut & finish**.
2. Choose **Any available**.
3. Pick a date, then an evening slot (evening slots show the risk engine in action).
4. Enter a name and a 10-digit Indian phone.
5. Click **Pay ₹170 deposit**.
6. Land on **You're booked**.

> “That was a real booking. The slot is held, the deposit is captured in mock mode, and the booking is confirmed immediately. No keys needed for this demo.”

Open the receipt and point out the booking reference, `.ics` download, and cancellation policy.

## 0:45–1:05 — Hinglish AI

Switch to the chat widget.

Type:

```text
Hi, kal shaam haircut available hai?
```

> “It answers in Hinglish from live data. It will never invent a price or a slot — availability and booking are tool calls. If it can't help, it hands off to a human.”

Optional follow-up: `Parking hai?` or `Talk to a human`.

## 1:05–1:35 — The owner view

1. Sign in as `owner@demo-salon.test / demo1234`.
2. Open **Today**. Point out the schedule, revenue, and upcoming bookings.
3. Open **Bookings**. Search the phone number you just used.
4. Point at the new row: status, payment, and the risk badge.
5. Search **Yash Thakkar** to show a seeded **High risk** booking.

> “Risk is explainable, not a black box: first visit, short notice, evening, bad history. High risk forces a 20% deposit automatically, even when the business normally takes none.”

Open **Customers** and search the same phone number to show visit history, then open **Services** to show the service and deposit configuration.

## 1:35–1:55 — The money view

Open **Analytics**.

> “Revenue, bookings per day, top services, repeat rate, no-show rate and peak hours — all computed from the same bookings. The salon can see which service pays the rent and which hours need staff.”

Close on **Settings** to show deposit %, cancellation window, refund policy and FAQs — the policy the assistant and payment flow actually use.

## 1:55–2:00 — Close

> “Public booking, Hinglish AI, UPI deposits, risk scoring and analytics. Fully multi-tenant in demo mode, and each paying client gets a dedicated deployment. Every integration has a mock mode, so I can set this up for a client quickly.”

---

## Backup lines

- **No slots?** Pick another date, or run `pnpm db:seed` to rebuild availability.
- **Payment screen too slow?** Mock mode is local; refresh once. The booking is only confirmed after capture.
- **Demo database has extra test bookings?** Search by the phone number used in this demo instead of relying on the first row.
- **Chat not replying?** Check the dev server log; mock mode needs no credentials but the AI provider must be `mock` (the default).
- **Owner login redirects?** Confirm the app origin matches `NEXTAUTH_URL`; use `localhost`, not a different host alias.
