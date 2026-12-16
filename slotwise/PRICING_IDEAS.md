# SlotWise launch pricing

Positioning: **“Your booking page, AI front desk and no-show insurance — set up for you.”**
Target: independent salons, clinics, gyms, tutors and studios in Indian metros and Tier-2 cities. Buyer is the owner, not a developer.

The product is sold as **done-for-you setup + monthly subscription** on a **dedicated deployment per paying client**. Razorpay transaction fees are passed through at cost. Prices below exclude GST. The source of truth for the product UI is [`lib/pricing.ts`](lib/pricing.ts).

---

## Launch plans

| Plan | Monthly | Setup (one-time) | Included |
| --- | --- | --- | --- |
| **Starter** | ₹1,499 | ₹4,999 | One location, booking page, services, staff hours, deposits, owner dashboard, customer records |
| **Growth** | ₹2,999 | ₹9,999 | Everything in Starter, AI assistant (web chat, Hinglish), transparent no-show risk scoring, analytics |
| **Multi-site** | ₹4,999 | ₹19,999 | Everything in Growth for up to five locations, consolidated reporting, priority support, custom policies |

Launch prices are introductory to win the first clients. GST is extra. Final scope is confirmed on the setup call.

### Annual and pilot options

- Pay 10 months, get 12 — **two months free**.
- 10% off setup when the annual plan is paid upfront.
- **14-day pilot on Growth**: if the client does not continue, charge only the setup fee.

---

## Setup add-ons

All add-ons stay below the ₹25,000 launch ceiling.

| Add-on | Price |
| --- | --- |
| Extra location beyond plan | ₹4,999 setup + ₹1,499/month |
| Data migration from an existing tool | ₹1,999–₹4,999 |
| Custom FAQ and assistant tuning | ₹1,999 |
| On-site training (within city) | ₹2,999 + travel |
| Custom integration beyond the booking page | ₹4,999+ (quoted after scoping) |
| Extra owner login or data export | Free |

---

## Usage add-ons

| Item | Price |
| --- | --- |
| AI conversations beyond fair use | ₹299 per 500 assistant messages |
| White-label booking page (remove SlotWise footer) | ₹499/month |
| Additional custom report | ₹999 one-time |

Razorpay payment gateway fees are passed through at cost from the client's own Razorpay account. There are no messaging or template charges.

---

## What each plan should emphasise

### Starter
- “Stop losing bookings because nobody picked up the phone.”
- Self-serve booking link, confirmation page, receipt, and calendar file.
- Deposit rules and cancellation policy. Upgrade path is obvious after the first no-show.

### Growth
- “The plan that pays for itself with two saved no-shows.”
- AI answers prices/timings/slots in Hinglish and can book, reschedule, or cancel.
- High-risk deposits that protect evening and short-notice slots.
- Dashboard answers: revenue, busiest hours, repeat customers, no-show rate.

### Multi-site
- “One brand, five locations, one view.”
- Consolidated revenue and no-show comparison.
- Location-specific staff, services and policies.
- Priority support and custom policies.

---

## Anchoring and packaging notes

- Quote **setup + 3 months** together: e.g. Growth = ₹9,999 + ₹8,997 = **₹18,996** to start.
- Show the cost of one no-show: a ₹1,500 service with 8 no-shows/month is ₹12,000 lost. Growth at ₹2,999 is easy math.
- Charge setup **before** the build starts; monthly starts on go-live, not on signing.
- Do not discount monthly below ₹1,499; discount setup or add a free month instead.
- Keep a **₹999 “Booking page only”** entry plan for price-sensitive solos; it creates a pipeline for Growth.
- Raise prices after the first 10 clients. The product is operational infrastructure, not a website.
- Never put a single package or setup fee over ₹25,000 in launch materials.

---

## Objection handling

**“We already use a diary.”**
> “Keep the diary. SlotWise is the front door and the follow-up. The owner sees today's calendar on a phone; the front desk does not have to copy numbers from Instagram DMs.”

**“Our customers won't pay a deposit.”**
> “Most bookings can stay deposit-free. The deposit is targeted: only high-risk bookings are asked for 20%. You can turn it off per service.”

**“AI will say wrong prices.”**
> “It can only quote prices from your service list and only book slots the system says are free. If it cannot answer, it hands the chat to a human.”

**“We tried an app and staff stopped using it.”**
> “This is set up around your current services and policies. Training is included, and the owner dashboard is one page on a phone.”

**“Why is there a setup fee?”**
> “We provision your own deployment, configure your services, staff, hours and policies, test payments, and train you. Setup is where the done-for-you value is; monthly is the software.”

---

## Expansion revenue

1. **Review growth** — Google review request workflows after visits.
2. **Packages/memberships** — prepaid bundles and recurring appointments.
3. **Marketing pages** — service-specific landing pages per location.
4. **Staff performance** — utilisation, rebooking rate, revenue per chair.
5. **Insurance/EMI** — payment options for higher-ticket clinics.
6. **Franchise dashboard** — consolidated reporting and central pricing control.
7. **White-label reseller** — custom monthly quote for agencies managing 10+ clients.

The goal is not to sell more software. It is to become the system the owner checks every morning.
