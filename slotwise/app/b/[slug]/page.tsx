import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarDays, Clock3, Mail, MapPin, Phone, ShieldCheck, Sparkles, Star } from "lucide-react";
import { BookingWizard } from "@/components/public/booking-wizard";
import { ChatWidget } from "@/components/public/chat-widget";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getBusinessWithCatalog, listWorkingHours } from "@/lib/repositories";
import { isClientMode } from "@/lib/site";
import { hoursSummary } from "@/lib/public/hours";
import { todayKey } from "@/lib/time";
import { initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const business = await getBusinessWithCatalog(params.slug);
  if (!business) return { title: "Business not found" };
  return {
    title: `${business.name} — Book an appointment`,
    description: business.tagline ?? business.description ?? `Book an appointment at ${business.name}.`,
    robots: isClientMode() ? undefined : { index: false, follow: false },
  };
}

export default async function PublicBusinessPage({ params }: { params: { slug: string } }) {
  const business = await getBusinessWithCatalog(params.slug);
  if (!business) notFound();

  const hours = await listWorkingHours(business.id);
  const openHours = hoursSummary(hours);
  const today = todayKey(business.timezone);

  const faqs = Array.isArray(business.faqs)
    ? (business.faqs as { question?: string; answer?: string }[]).filter((item) => item?.question && item?.answer)
    : [];

  return (
    <main className="min-h-screen bg-cream pb-20">
      <div style={{ borderColor: `${business.brandColor}33` }} className="border-b bg-card/60">
        <header className="container flex h-16 items-center justify-between gap-4">
          <Link href={`/b/${business.slug}`} className="flex items-center gap-2.5">
            <span
              className="grid h-9 w-9 place-items-center rounded-xl text-sm font-bold text-white shadow-sm"
              style={{ backgroundColor: business.brandColor }}
            >
              {initials(business.name)}
            </span>
            <span>
              <span className="block text-sm font-semibold leading-tight">{business.name}</span>
              <span className="block text-[10px] text-muted-foreground">{business.city ?? "India"}</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <a href={`tel:${business.phone}`} className="hidden items-center gap-1.5 text-xs font-medium text-foreground/70 hover:text-foreground sm:flex">
              <Phone className="h-3.5 w-3.5" /> {business.phone}
            </a>
            <Badge variant="outline" className="gap-1 border-foreground/15 bg-card text-[9px]">
              <Sparkles className="h-3 w-3 text-clay" /> AI assistant
            </Badge>
          </div>
        </header>
      </div>

      <section
        className="relative overflow-hidden border-b"
        style={{
          borderColor: `${business.brandColor}22`,
          backgroundImage: `radial-gradient(circle at 12% 0%, ${business.brandColor}1f, transparent 45%), radial-gradient(circle at 90% 20%, ${business.brandColor}10, transparent 40%)`,
        }}
      >
        <div className="container py-10 sm:py-14">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2">
                <span
                  className="grid h-14 w-14 place-items-center rounded-2xl text-lg font-bold text-white shadow-lg"
                  style={{ backgroundColor: business.brandColor }}
                >
                  {initials(business.name)}
                </span>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    {business.tagline ?? "Appointments"}
                  </p>
                  <h1 className="display text-3xl leading-tight sm:text-5xl">{business.name}</h1>
                </div>
              </div>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-foreground/70 sm:text-base">
                {business.description ?? `${business.name} takes appointments online. Pick a service, choose a time, and pay a deposit if required.`}
              </p>
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-foreground/65">
                {business.address && (
                  <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {business.address}</span>
                )}
                <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> {openHours}</span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-2xl border bg-card/70 px-4 py-3">
              <Star className="h-4 w-4 fill-amber text-amber" />
              <div>
                <p className="text-xs font-semibold">Book in under a minute</p>
                <p className="text-[10px] text-muted-foreground">Live slots · instant confirmation</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <BookingWizard
          business={{
            slug: business.slug,
            name: business.name,
            brandColor: business.brandColor,
            timezone: business.timezone,
            depositPercent: business.depositPercent,
            cancellationWindowHours: business.cancellationWindowHours,
            refundPolicy: business.refundPolicy,
            address: business.address,
            phone: business.phone,
          }}
          services={business.services.map((service) => ({
            id: service.id,
            name: service.name,
            description: service.description,
            durationMin: service.durationMin,
            priceInr: service.priceInr,
            depositPercent: service.depositPercent ?? business.depositPercent,
          }))}
          staff={business.staff.map((member) => ({
            id: member.id,
            name: member.name,
            title: member.title,
            color: member.color,
            serviceIds: member.services.map((assignment) => assignment.serviceId),
          }))}
          todayKey={today}
        />

        <aside className="space-y-4 lg:sticky lg:top-6">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Visit {business.name}</h2>
            <div className="mt-3 space-y-2.5 text-xs text-foreground/70">
              {business.address && (
                <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span>{business.address}{business.city ? `, ${business.city}` : ""}</span></p>
              )}
              <p className="flex items-start gap-2"><Phone className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <a href={`tel:${business.phone}`} className="hover:text-foreground">{business.phone}</a></p>
              <p className="flex items-start gap-2"><Mail className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <a href={`mailto:${business.email}`} className="break-all hover:text-foreground">{business.email}</a></p>
              <p className="flex items-start gap-2"><CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span>{openHours}</span></p>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-teal" /> Good to know</h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-foreground/70">
              <li className="flex justify-between gap-3 border-b pb-2">
                <span>Deposit</span>
                <span className="font-medium text-foreground">{business.depositPercent > 0 ? `${business.depositPercent}% of service price` : "Not required"}</span>
              </li>
              <li className="flex justify-between gap-3 border-b pb-2">
                <span>Free cancellation</span>
                <span className="font-medium text-foreground">Up to {business.cancellationWindowHours}h before</span>
              </li>
              <li className="pt-0.5 text-[11px] leading-relaxed">{business.refundPolicy}</li>
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold">The team</h2>
            <div className="mt-3 space-y-2.5">
              {business.staff.map((member) => (
                <div key={member.id} className="flex items-center gap-2.5">
                  <span
                    className="grid h-8 w-8 place-items-center rounded-full text-[10px] font-bold text-white"
                    style={{ backgroundColor: member.color }}
                  >
                    {initials(member.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{member.name}</p>
                    {member.title && <p className="truncate text-[10px] text-muted-foreground">{member.title}</p>}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="rounded-2xl border border-ink/10 bg-ink p-5 text-cream">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream/55">
              <Sparkles className="h-3 w-3" /> Not sure what to pick?
            </p>
            <p className="mt-2 text-sm font-medium leading-relaxed">
              Ask the assistant. It knows the live calendar and this business's prices.
            </p>
            <p className="mt-3 rounded-xl bg-cream/10 px-3 py-2 text-xs text-cream/80">
              “Kal shaam haircut ke liye slot hai?”
            </p>
            <p className="mt-3 flex items-center gap-1.5 text-[10px] text-cream/50">
              <Sparkles className="h-3 w-3" /> English · हिंदी · Hinglish
            </p>
          </div>
        </aside>
      </section>

      {faqs.length > 0 && (
        <section className="container mt-10">
          <h2 className="display text-2xl">Questions, answered.</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {faqs.slice(0, 6).map((faq) => (
              <Card key={faq.question} className="p-4">
                <p className="text-sm font-semibold">{faq.question}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{faq.answer}</p>
              </Card>
            ))}
          </div>
        </section>
      )}

      <footer className="container mt-14 flex flex-col items-center justify-between gap-2 border-t pt-6 text-[10px] text-muted-foreground sm:flex-row">
        <p>© 2026 {business.name}. Appointments handled by SlotWise.</p>
        <Link href="/" className="inline-flex items-center gap-1 hover:text-foreground">
          Powered by SlotWise <ArrowUpRight className="h-3 w-3" />
        </Link>
      </footer>

      <ChatWidget slug={business.slug} businessName={business.name} brandColor={business.brandColor} />
    </main>
  );
}
