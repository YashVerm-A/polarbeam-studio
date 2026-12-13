import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Bot,
  CalendarCheck2,
  ChartNoAxesCombined,
  Clock3,
  IndianRupee,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const features = [
  {
    icon: CalendarCheck2,
    title: "A booking page that actually converts",
    body: "Service, staff, live slots, deposit, confirmation — five taps on mobile, in the customer's language.",
  },
  {
    icon: Bot,
    title: "AI front desk, English to Hinglish",
    body: "The assistant checks real availability, books, reschedules, answers FAQs, and hands off to a human when needed.",
  },
  {
    icon: IndianRupee,
    title: "UPI deposits without the chase",
    body: "Razorpay or a built-in mock mode. High-risk bookings are asked for a deposit automatically.",
  },
  {
    icon: ShieldCheck,
    title: "No-show protection you can explain",
    body: "A transparent rule engine scores every booking, shows why, and adds an extra reminder for high risk.",
  },
  {
    icon: BellRing,
    title: "Reminders that leave the building",
    body: "Confirmation, 24-hour and 2-hour nudges, review requests, and win-backs — queued and logged.",
  },
  {
    icon: ChartNoAxesCombined,
    title: "The numbers an owner checks daily",
    body: "Revenue, bookings, top services, repeat rate, no-show rate, and peak hours on one screen.",
  },
];

const chat = [
  { from: "customer", text: "Kal shaam 4 baje haircut available hai?" },
  { from: "assistant", text: "Haan! Kal 4:00 pm with Aisha — ₹900, ₹180 deposit. Book kar dun?" },
  { from: "customer", text: "Haan kar do" },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-x-hidden">
      <header className="sticky top-0 z-40 border-b border-foreground/10 bg-cream/85 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5" aria-label="SlotWise home">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-ink text-cream">
              <Clock3 className="h-4 w-4" />
            </span>
            <span className="font-display text-xl tracking-tight">SlotWise</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-foreground/70 md:flex" aria-label="Main">
            <a href="#product" className="transition-colors hover:text-foreground">Product</a>
            <a href="#demos" className="transition-colors hover:text-foreground">Live demos</a>
            <a href="#pricing" className="transition-colors hover:text-foreground">Pricing</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/login">Owner sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/b/demo-salon">
                Try the demo <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="relative grain">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_18%_10%,rgba(217,85,47,0.10),transparent_45%),radial-gradient(circle_at_85%_30%,rgba(12,107,93,0.10),transparent_40%)]" />
        <div className="container grid items-center gap-14 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
          <div className="max-w-xl">
            <Badge variant="outline" className="mb-6 gap-1.5 border-foreground/15 bg-card/60 px-3 py-1 text-[10px]">
              <Sparkles className="h-3 w-3 text-clay" />
              Bookings + AI support, built for India
            </Badge>
            <h1 className="display text-[2.9rem] leading-[0.98] sm:text-6xl lg:text-[4.2rem]">
              Your calendar, with a front desk that never sleeps.
            </h1>
            <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-foreground/70">
              SlotWise gives salons, clinics, gyms, tutors, and studios a branded booking page,
              a WhatsApp-savvy AI assistant, UPI deposits, and a dashboard that shows exactly
              what tomorrow looks like.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/b/demo-salon">
                  Book at the demo salon <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">Open the owner dashboard</Link>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-teal" /> Zero double bookings</span>
              <span className="inline-flex items-center gap-1.5"><MessageCircle className="h-3.5 w-3.5 text-teal" /> English · हिंदी · Hinglish</span>
              <span className="inline-flex items-center gap-1.5"><IndianRupee className="h-3.5 w-3.5 text-teal" /> UPI & Razorpay ready</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[470px] lg:mr-0">
            <div className="absolute -left-6 top-12 hidden -rotate-3 rounded-2xl border bg-card px-4 py-3 shadow-lg sm:block">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Tomorrow</p>
              <p className="mt-0.5 text-lg font-semibold">12 bookings</p>
              <p className="text-xs text-teal">86% capacity</p>
            </div>
            <Card className="relative overflow-hidden rounded-[26px] border-foreground/10 bg-card/95 shadow-[0_30px_80px_-30px_rgba(25,21,16,0.35)]">
              <div className="flex items-center justify-between border-b bg-ink px-5 py-4 text-cream">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-cream/55">Noor Salon & Spa</p>
                  <p className="font-display text-lg">Thursday, 11 Dec</p>
                </div>
                <span className="rounded-full bg-cream/10 px-2.5 py-1 text-[10px] font-semibold">LIVE</span>
              </div>
              <div className="space-y-2.5 p-4">
                {[
                  { time: "10:30", name: "Riya S.", service: "Haircut", staff: "Aisha", color: "#0C6B5D" },
                  { time: "11:45", name: "Kabir M.", service: "Beard trim", staff: "Rohan", color: "#D9552F" },
                  { time: "1:00", name: "Ananya P.", service: "Facial", staff: "Meera", color: "#8A6A2F" },
                  { time: "2:15", name: "Dev T.", service: "Hair colour", staff: "Rohan", color: "#D9552F" },
                ].map((item) => (
                  <div key={item.time} className="flex items-center gap-3 rounded-xl border bg-background/60 px-3 py-2.5">
                    <span className="w-11 text-xs font-semibold tabular text-foreground/55">{item.time}</span>
                    <span className="h-8 w-1 rounded-full" style={{ backgroundColor: item.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">{item.name} <span className="font-normal text-muted-foreground">· {item.service}</span></p>
                      <p className="text-[11px] text-muted-foreground">{item.staff}</p>
                    </div>
                    <Badge variant={item.name === "Ananya P." ? "warning" : "success"} className="text-[9px]">
                      {item.name === "Ananya P." ? "Medium" : "Low"}
                    </Badge>
                  </div>
                ))}
              </div>
              <div className="border-t bg-secondary/40 p-4">
                <div className="rounded-2xl rounded-bl-md bg-ink p-3 text-cream shadow-md">
                  <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-cream/60">
                    <Bot className="h-3 w-3" /> SlotWise assistant
                  </div>
                  <div className="space-y-2">
                    {chat.map((line, index) => (
                      <p
                        key={index}
                        className={
                          line.from === "customer"
                            ? "ml-6 rounded-xl rounded-br-sm bg-cream/10 px-3 py-2 text-xs leading-snug text-cream/90"
                            : "mr-3 rounded-xl rounded-bl-sm bg-clay px-3 py-2 text-xs font-medium leading-snug text-white"
                        }
                      >
                        {line.text}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
            <div className="absolute -bottom-5 -right-2 rotate-2 rounded-2xl border bg-card px-4 py-3 shadow-lg">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Deposit collected</p>
              <p className="mt-0.5 text-lg font-semibold text-teal">₹1,240</p>
            </div>
          </div>
        </div>
      </section>

      <section id="product" className="border-y bg-card/50">
        <div className="container py-16 lg:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow">Everything in one place</p>
            <h2 className="display mt-3 text-3xl sm:text-4xl">Less admin. Fewer empty chairs.</h2>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title} className="group p-5 transition-colors hover:border-foreground/25">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-foreground transition-colors group-hover:bg-ink group-hover:text-cream">
                  <feature.icon className="h-[18px] w-[18px]" />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="demos" className="container py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <p className="eyebrow">Two tenants, one codebase</p>
            <h2 className="display mt-3 text-3xl sm:text-4xl">Walk through a real booking.</h2>
            <p className="mt-3 text-foreground/65">
              Every demo runs offline with mock payments, WhatsApp, and AI. Nothing to configure,
              no keys to paste.
            </p>
          </div>
          <Button asChild variant="ghost">
            <Link href="/login">Owner login <ArrowRight className="h-4 w-4" /></Link>
          </Button>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <Link href="/b/demo-salon" className="group relative overflow-hidden rounded-[24px] border bg-[#1C1712] p-7 text-cream transition-transform hover:-translate-y-0.5 sm:p-9">
            <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-clay/30 blur-2xl" />
            <div className="relative">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-cream/20 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-cream/70">Salon</span>
                <ArrowRight className="h-5 w-5 text-cream/50 transition-transform group-hover:translate-x-1 group-hover:text-cream" />
              </div>
              <h3 className="font-display mt-10 text-3xl">Noor Salon & Spa</h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-cream/60">
                Hair, colour, and skin in Bandra. Hinglish assistant, variable service durations,
                deposits, and a Monday holiday.
              </p>
              <div className="mt-7 flex flex-wrap gap-2 text-[11px]">
                {["5 services", "3 stylists", "Hinglish AI", "Deposit"].map((item) => (
                  <span key={item} className="rounded-full border border-cream/15 px-2.5 py-1 text-cream/70">{item}</span>
                ))}
              </div>
            </div>
          </Link>
          <Link href="/b/demo-clinic" className="group relative overflow-hidden rounded-[24px] border bg-[#0C3B35] p-7 text-[#EFF8F4] transition-transform hover:-translate-y-0.5 sm:p-9">
            <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#5AB8A5]/25 blur-2xl" />
            <div className="relative">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-white/20 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-white/70">Clinic</span>
                <ArrowRight className="h-5 w-5 text-white/50 transition-transform group-hover:translate-x-1 group-hover:text-white" />
              </div>
              <h3 className="font-display mt-10 text-3xl">Meridian Dental & Skin</h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/65">
                A two-doctor clinic with 30-minute consults, longer procedures, and a stricter
                cancellation policy. Same dashboard.
              </p>
              <div className="mt-7 flex flex-wrap gap-2 text-[11px]">
                {["5 services", "3 doctors", "Buffer-aware", "Policy FAQ"].map((item) => (
                  <span key={item} className="rounded-full border border-white/15 px-2.5 py-1 text-white/70">{item}</span>
                ))}
              </div>
            </div>
          </Link>
        </div>
      </section>

      <section className="border-y bg-ink py-16 text-cream lg:py-20">
        <div className="container grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/50">Why owners keep it</p>
            <h2 className="display mt-3 text-3xl sm:text-4xl">The assistant is only as good as the facts behind it.</h2>
            <p className="mt-4 max-w-md text-cream/65">
              SlotWise never invents a price or a slot. Every answer is pulled from the business's
              own services, hours, holidays, FAQs, and live calendar — with a human handoff when the
              question is outside the script.
            </p>
            <div className="mt-7 grid grid-cols-3 gap-4">
              {[
                { value: "0", label: "double bookings" },
                { value: "3", label: "languages" },
                { value: "5", label: "message types" },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="display text-3xl text-cream">{stat.value}</p>
                  <p className="mt-1 text-[11px] text-cream/50">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: Users, title: "Tenant-scoped by design", body: "Every query and mutation carries the tenant ID. Isolation is tested, not assumed." },
              { icon: Clock3, title: "Asia/Kolkata, properly", body: "UTC storage, local rendering, date keys that survive midnight and travel." },
              { icon: Star, title: "Policies in the flow", body: "Cancellation windows and refunds are applied by the same engine the assistant uses." },
              { icon: MessageCircle, title: "Mock-first integrations", body: "Payments, WhatsApp, and AI each have a real adapter behind an env flag." },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-cream/10 bg-cream/[0.04] p-4">
                <item.icon className="h-4 w-4 text-cream/60" />
                <p className="mt-3 text-sm font-semibold">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-cream/55">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="container py-16 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Done-for-you setup</p>
          <h2 className="display mt-3 text-3xl sm:text-4xl">Start with one location.</h2>
          <p className="mt-3 text-foreground/65">
            Indicative India pricing. Setup includes branding, services, staff hours, policies,
            WhatsApp templates, and a test booking.
          </p>
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {[
            { name: "Starter", price: "₹2,499", setup: "₹14,999 setup", body: "One location, booking page, reminders, deposits, dashboard.", accent: false },
            { name: "Growth", price: "₹4,999", setup: "₹24,999 setup", body: "Everything in Starter plus the AI assistant, WhatsApp automation, risk scoring, and analytics.", accent: true },
            { name: "Multi-site", price: "₹9,999", setup: "₹49,999 setup", body: "Up to five locations, consolidated reporting, priority support, and custom policies.", accent: false },
          ].map((plan) => (
            <Card key={plan.name} className={plan.accent ? "relative border-ink bg-card p-6 shadow-xl" : "p-6"}>
              {plan.accent && (
                <span className="absolute -top-3 left-6 rounded-full bg-clay px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                  Most popular
                </span>
              )}
              <p className="text-sm font-semibold">{plan.name}</p>
              <p className="mt-3 display text-3xl">{plan.price}<span className="text-sm font-normal text-muted-foreground">/mo</span></p>
              <p className="mt-1 text-[11px] text-muted-foreground">{plan.setup}</p>
              <p className="mt-4 text-sm leading-relaxed text-foreground/70">{plan.body}</p>
              <Button asChild variant={plan.accent ? "default" : "outline"} className="mt-5 w-full">
                <Link href="/b/demo-salon">See it in action</Link>
              </Button>
            </Card>
          ))}
        </div>
        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          Demo pricing for the portfolio build. Final quotes depend on locations, message volume, and integrations.
        </p>
      </section>

      <footer className="border-t bg-card/40">
        <div className="container flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-ink text-cream"><Clock3 className="h-4 w-4" /></span>
              <span className="font-display text-xl">SlotWise</span>
            </div>
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-muted-foreground">
              A booking and customer-support product for appointment businesses in India.
              A Polarbeam Studio build.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-foreground/70">
            <Link href="/b/demo-salon" className="hover:text-foreground">Salon demo</Link>
            <Link href="/b/demo-clinic" className="hover:text-foreground">Clinic demo</Link>
            <Link href="/login" className="hover:text-foreground">Owner login</Link>
            <a href="#pricing" className="hover:text-foreground">Pricing</a>
          </div>
        </div>
        <div className="border-t">
          <div className="container flex flex-col gap-2 py-4 text-[10px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 Polarbeam Studio · SlotWise runs with mock integrations by default.</p>
            <p>Made for Indian small businesses.</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
