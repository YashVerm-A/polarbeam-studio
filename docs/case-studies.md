# Case studies

**Live site:** <https://polarbeam.dev/> ·
**Services and pricing:** <https://polarbeam.dev/services.html>

Seven self-initiated demos, not client work. Each one exists to answer a single question a prospect is already asking: _can this person build the thing I need?_ Six are zero-cost static demos that run without a backend and keep their data in the visitor's browser. The seventh, SlotWise, is a full-stack SaaS with its own database, Docker setup and test suite. Where the production version needs infrastructure, the repo ships that code too.

The six static demos are live on GitHub Pages from the links above. Each one also has a full case-study page with a screenshot, feature breakdown, stack, and a launch button: [NexaCRM](../projects/nexacrm/overview.html), [Aster Dental](../projects/aster-dental/overview.html), [LeadFlow](../projects/leadflow/overview.html), [ReplyIQ](../projects/replyiq/overview.html), [PixelPress](../projects/pixelpress/overview.html) and [CutOut](../projects/cutout/overview.html). SlotWise cannot run on Pages — it needs PostgreSQL, a Node server and webhooks — so it ships with a one-click Render blueprint in the repository root. Until that is deployed, the SlotWise case study and Docker setup are the proof.

---

## 01 · NexaCRM

**Problem.** Small teams run their pipeline in a spreadsheet because full CRMs are expensive, overbuilt, and need training. Leads get stale, nobody knows the real pipeline value, and "we'll follow up" lives in someone's inbox.

**Build.** A single-page CRM with seeded leads, dashboard totals, search, stage/source filters, sorting, a table view, and a kanban board. Leads can be dragged between stages or moved with the keyboard. A detail drawer holds contact info and timestamped notes. CSV import and export move data in and out. Everything persists in `localStorage`; corrupt or missing data falls back to the seed set instead of breaking the page. The layout works from 360px to desktop.

**Result.** A working pipeline with no login, no server, and no hosting cost. A visitor can add a lead, move it to _proposal_, write a note, export the pipeline, and reload without losing anything.

**Pitch.** Custom CRM builds, pipeline setup, and migrations from spreadsheets. The demo is the scoping conversation: which stages, which fields, which two reports actually get looked at.

**Try it.** Add a lead → drag it across the board → open the drawer and add a note → export the CSV.

---

## 02 · Aster Dental

**Problem.** Most clinic sites describe the clinic but don't book anyone. Patients decide on a phone, often at night, and the path from "I need a dentist" to "appointment requested" is a contact form that disappears into an inbox.

**Build.** A conversion-focused one-page site: a booking card in the hero, six treatments, transparent plan pricing, doctor profiles, a visit process, testimonials, location, FAQ, and Dentist structured data. The booking form validates name, treatment, preferred day, and time, then builds a `wa.me` deep link with a prefilled message so the request lands in WhatsApp immediately. If the browser blocks the link, the same message can be copied. No backend, no form service, no monthly fee.

**Result.** A site that looks like a real clinic and books like one. It loads fast, works on a 360px phone, exposes the right local-business metadata, and has one obvious next action on every screen.

**Pitch.** Business websites, landing pages, and local SEO for clinics, salons, and local services. The demo shows the difference between a brochure and a booking path.

**Try it.** Fill the booking card → submit → the WhatsApp message is prefilled and ready to send.

---

## 03 · LeadFlow

**Problem.** Owners are told to "automate lead follow-up" but can't see what that means. A form-to-CRM pipeline is invisible until it's built, so buying one is an act of faith.

**Build.** A lead form wired to a visible four-step pipeline: capture, validate, route, notify. When a lead is submitted, each node lights up in sequence, then four output tabs show the exact artifacts: the Google Sheet row, the notification email, the WhatsApp message, and the webhook JSON. Recent runs persist locally (capped at ten), repeated clicks are ignored while a run is in flight, and reset is two-step.

The repo also includes a ready-to-deploy Google Apps Script backend (`projects/leadflow/apps-script/Code.gs`) and a setup guide. That is the zero-cost production version: a Google Form or web form posts to Apps Script, which writes a Sheet row, emails the owner, and can call a webhook.

**Result.** A prospect can watch the automation before buying it. The demo doubles as the specification: fields, validation rules, routing logic, and message templates are all visible.

**Pitch.** Lead automation, form-to-CRM pipelines, and WhatsApp/email workflows. The deploy guide proves it can run on free infrastructure, not just in a slide.

**Try it.** Submit a lead → watch all four steps → open each output tab → check the run history after reload.

---

## 04 · ReplyIQ

**Problem.** Most small businesses either ignore reviews or answer them with the same "thanks for your feedback" paragraph. Both cost trust. The owners who do want help don't want another subscription, and they don't want to hand a customer review to a random tool.

**Build.** A review reply studio with an offline engine and an optional live model. The offline engine reads sentiment and themes — wait time, service, value, comfort, cleanliness, food, booking, delivery, finish, atmosphere — then writes distinct Warm, Professional, and Brief drafts. Tones are multi-select and the output includes one card per selected tone. Drafts name the specific detail ("the 25-minute wait"), avoid invented refunds or timelines, and sign off with the business name.

The offline path is the default and needs no key or network. A visitor can connect their own Gemini key, stored only in `localStorage` and sent only to Google. The call has a 25-second timeout, treats the review as data rather than instructions, and falls back to the offline drafts with a visible notice on rejection, rate limits, or bad JSON. The page includes prompt-design notes and a FastAPI example that keeps the key server-side for production.

**Result.** Three usable drafts in under a minute, even with no key. Copy works for one draft or all three. Settings survive reload, keys can be removed, and corrupted settings recover to demo mode.

**Pitch.** AI integrations, review management, and support automation. This is the honest version of an AI demo: the offline path proves the workflow; the server example proves it can be shipped safely.

**Try it.** Keep all three tones → write replies → switch to the salon and clinic samples → copy a draft. Then open **Connect Gemini** to see the key flow, and try a deliberately invalid key to watch the fallback.

---

## 05 · PixelPress

**Problem.** Every small business site ships hero images straight from a camera or a stock download: several megabytes, no modern format, no resize. The result is a slow site, a worse search ranking, and a hosting bill for bytes nobody needed to send. The owners don't know the files are the problem, and the "fix" usually means a subscription to a compression service.

**Build.** A browser image optimizer with a real before/after comparison. Load the generated studio sample or drop a JPEG, PNG, or WebP, then choose a format (WebP, JPEG, or AVIF where the browser can encode it), a quality level, and a maximum edge length. The page re-encodes locally with canvas, shows original size, output size, savings, dimensions, and encode time, and lets the visitor drag a divider between the original and the result. Downloads use the chosen settings; JPEG flattens transparency onto white instead of producing black edges. Unsupported encoders are detected and disabled rather than failing silently.

**Result.** A 90 KB sample comes out at 22 KB WebP (−76%), and a 552 KB upload compresses to 21 KB in the tested settings. Everything happens in the tab, with no upload and no service to pay for.

**Production path.** `aws/pixelpress-sam/` is a complete SAM stack: an upload bucket, a Python Lambda running Pillow, a private output bucket, and CloudFront in front with an origin access control. `template.yaml` defines the resources, `lambda/app.py` is tested against a local Pillow install, and the README covers deploy, cost, caching, and cleanup.

**Pitch.** Image pipelines, performance work, and serverless AWS builds. The browser tool proves the transformation; the SAM stack proves it can run at scale without a server to manage.

**Try it.** Load the sample → switch to WebP → drag quality down → watch the savings and the comparison → download. Then open `aws/pixelpress-sam/README.md` for the production version.

---

## 06 · CutOut

**Problem.** Background removal is the most requested image edit for product catalogues, portraits, and marketplaces, and the usual answers are a subscription editor or an API that receives every photo. Neither is acceptable when the photos are unreleased products or private portraits, and both add a per-image cost that quietly grows.

**Build.** A real U²-Netp segmentation model running in the browser through ONNX Runtime Web. The first run downloads the 4.4 MB model and the pinned wasm runtime once (~16 MB total), then every image is processed on the device: resize to 320 × 320, normalize, run the ONNX graph, normalize the saliency mask, scale it to the photo, and composite with `destination-in`. The UI has a sample portrait, drag-and-drop upload, progress states for download and inference, a cutout/original toggle, transparent/white/black/bone backgrounds for download, and a transparent PNG export. Failures surface as readable messages instead of a dead button. Output is capped at 2600 px for tab memory.

**Result.** The sample segments in about 1.1–1.6 seconds after the model is cached, and the exported PNG has real alpha (corner alpha 0, full range 0–255). Photos never leave the tab; the only network requests are the page assets, model, and wasm, all from the same origin.

**Production path.** `python/cutout-service/` is a FastAPI + onnxruntime service that loads the same ONNX model once at startup and returns a transparent PNG from `POST /remove`. It enforces a 15 MB upload limit and a 40-megapixel decode limit, handles EXIF rotation, and ships with tests (health, bad type, empty upload, real segmentation) and a Dockerfile. The model notes record the input/output contract, hash, license, and how to swap in a larger model.

**Pitch.** On-device ML, image APIs, and computer-vision features. The browser demo is the privacy story; the Python service is the production story when a client needs an endpoint instead of a page.

**Try it.** Load the page → press **Remove background** → wait for the model → toggle original/cutout → choose white → download the PNG. Then run the service tests in `python/cutout-service/`.

---

## 07 · SlotWise

**Problem.** An appointment business loses money in three places: customers who do not show up, staff time spent confirming and re-confirming, and a WhatsApp inbox nobody answers after hours. The usual fix is five disconnected tools — a booking page, a payment link, a reminder app, a spreadsheet and a chat bot — none of which share the same slot or customer. Owners do not need another dashboard; they need the booking, the money and the follow-up to agree with each other.

**Build.** A multi-tenant SaaS for salons, clinics, gyms, tutors and studios. Customers book from a branded page: service → staff or "any available" → date → time → name and phone → deposit or full payment → receipt and calendar file. The slot engine respects service duration, before/after buffers, each staff member's weekly hours, staff holidays, business holidays, lead time and existing bookings. Unpaid bookings hold the slot for 15 minutes.

The hard parts are deliberately not hand-waved:

- **Double-booking.** Create and reschedule run in a serializable transaction with bounded retry, and a PostgreSQL exclusion constraint on `staffId` plus the padded time range is the final arbiter. Two simultaneous requests produce one booking; a direct SQL insert that overlaps is rejected by the database. Both paths are tested.
- **AI that cannot invent facts.** The assistant runs on the public page and over WhatsApp, in English, Hindi and Hinglish. Availability, booking, reschedule, cancel and FAQs are tool calls against tenant data. Prices come from the service table; slots come from the availability engine. Mock mode is a deterministic state machine using the same tools as the OpenAI and Anthropic adapters, so the zero-key demo and the tests exercise the real flow. Handoff stops automation until the customer types `MENU`.
- **No-show risk.** A transparent weighted score uses first visit, lead time, day and hour, prior no-shows, cancellations and completed visits, and returns human-readable reasons. High risk forces at least a 20% deposit and an extra reminder. The score is calculated before payment; a deposit is mitigation, not proof of attendance.
- **WhatsApp automation.** Confirmation, 24-hour and 2-hour reminders, review request and 45-day win-back are queued from booking events and dispatched by a cron route. Opt-out keywords cancel queued messages. Every send is logged as mocked or sent, and the webhook verifies signatures and deduplicates provider message ids.
- **Payments and policy.** Mock UPI checkout for the demo; Razorpay Orders, HMAC signature verification and webhook reconciliation in live mode. Cancellation and refunds use the tenant's own window and free-text policy — the same policy the assistant quotes.
- **Tenancy.** Every owner query is scoped by `tenantId`; dashboard routes derive the tenant only from the session. Tests prove that cross-tenant service, staff, booking and AI-session ids are rejected or ignored.

**Result.** Two seeded businesses — Glow & Co. salon and Twine Health clinic — share one deployment and one database, with six weeks of realistic bookings, payments, customers and a populated message log. A visitor can book with a mock deposit, see the booking on the owner dashboard with a risk badge, ask the Hinglish assistant for a slot, and run the reminder cron. The suite has 27 unit tests, 19 database/integration tests and 2 Playwright journeys. Everything external runs in mock mode by default, so the full product can be reviewed with no Razorpay, Meta or LLM account.

**Production path.** `slotwise/` ships the Dockerfile, compose file, Prisma migration and seed, environment template, and separate guides for Razorpay, WhatsApp Cloud API and real LLM providers. The entrypoint waits for Postgres, applies migrations and seeds only an empty database. A tenant-provisioning command creates a client and owner login without a code change.

**Pitch.** Booking platforms, multi-tenant SaaS, payments, WhatsApp automation and AI support for service businesses. The demo is the scoping conversation: which services, which staff hours, what deposit, which reminders, and which questions the assistant must answer from the client's own data.

**Try it.** `cd slotwise && cp .env.example .env && docker compose up --build` → open `/b/demo-salon` → book and pay a mock deposit → sign in as `owner@demo-salon.test / demo1234` → find the booking on **Today** and the High-risk example in **Bookings** → open **Analytics** and the **WhatsApp simulator**.

---

## How to use these in a pitch

| Prospect says                                                             | Send them                     |
| ------------------------------------------------------------------------- | ----------------------------- |
| "Our leads live in a spreadsheet and things fall through."                | NexaCRM                       |
| "Our website looks fine but nobody books from it."                        | Aster Dental                  |
| "We miss enquiries because they sit in an inbox."                         | LeadFlow                      |
| "We don't have time to answer reviews properly."                          | ReplyIQ                       |
| "Can you do AI without sending our data everywhere?"                      | ReplyIQ + the FastAPI example |
| "Our site is slow and the images are huge."                               | PixelPress                    |
| "We need image processing without a server bill."                         | PixelPress + the SAM stack    |
| "Every product photo needs its background removed."                       | CutOut                        |
| "Can background removal run without uploading customer photos?"           | CutOut + the FastAPI example  |
| "No-shows are killing us and reminders are manual."                       | SlotWise                      |
| "We need online booking, UPI deposits and WhatsApp in one place."         | SlotWise                      |
| "Can an AI answer prices and book appointments without making things up?" | SlotWise                      |

The sequence that works: send the one demo closest to their problem, ask them to try the specific workflow, then ask which parts they'd change for their business. That conversation is the scope.
