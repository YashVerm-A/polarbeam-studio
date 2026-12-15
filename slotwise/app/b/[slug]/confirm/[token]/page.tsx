import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import {
  ArrowLeft,
  CalendarCheck2,
  CalendarX2,
  CheckCircle2,
  Clock3,
  Download,
  MapPin,
  ShieldCheck,
  Sparkles,
  Ticket,
} from "lucide-react";
import { BookingPayment } from "@/components/public/booking-payment";
import { ChatWidget } from "@/components/public/chat-widget";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ensurePaymentOrder } from "@/lib/payments/service";
import { paymentsMode } from "@/lib/payments/razorpay";
import { getBookingByToken } from "@/lib/repositories";
import { formatInr, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your booking",
  robots: { index: false, follow: false },
};

const STATUS_COPY: Record<string, { label: string; tone: "success" | "warning" | "danger" | "muted" }> = {
  PENDING_PAYMENT: { label: "Awaiting deposit", tone: "warning" },
  CONFIRMED: { label: "Confirmed", tone: "success" },
  COMPLETED: { label: "Completed", tone: "muted" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
  NO_SHOW: { label: "No-show", tone: "danger" },
};

export default async function ConfirmBookingPage({
  params,
}: {
  params: { slug: string; token: string };
}) {
  const booking = await getBookingByToken(params.token);
  if (!booking || booking.tenant.slug !== params.slug) notFound();

  const business = booking.tenant;
  const timezone = business.timezone;
  const when = formatInTimeZone(booking.startAt, timezone, "EEEE, d MMMM yyyy");
  const time = formatInTimeZone(booking.startAt, timezone, "h:mm a");
  const endTime = formatInTimeZone(booking.endAt, timezone, "h:mm a");
  const status = STATUS_COPY[booking.status] ?? { label: booking.status, tone: "muted" as const };
  const needsPayment =
    booking.status === "PENDING_PAYMENT" && booking.depositInr > 0 && booking.paymentDueAt && booking.paymentDueAt.getTime() > Date.now();
  const checkout = needsPayment ? await ensurePaymentOrder(booking, business) : null;

  const paidLabel =
    booking.paymentStatus === "PAID"
      ? formatInr(booking.amountInr)
      : booking.paymentStatus === "DEPOSIT_PAID"
        ? `${formatInr(booking.depositInr)} deposit`
        : booking.paymentStatus === "REFUNDED"
          ? "Refunded"
          : "Nothing yet";

  return (
    <main className="min-h-screen bg-cream pb-20">
      <div className="border-b bg-card/60">
        <header className="container flex h-16 items-center justify-between gap-4">
          <Link href={`/b/${business.slug}`} className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl text-sm font-bold text-white" style={{ backgroundColor: business.brandColor }}>
              {initials(business.name)}
            </span>
            <span>
              <span className="block text-sm font-semibold leading-tight">{business.name}</span>
              <span className="block text-[10px] text-muted-foreground">Booking details</span>
            </span>
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/b/${business.slug}`}><ArrowLeft className="h-3.5 w-3.5" /> Book another</Link>
          </Button>
        </header>
      </div>

      <div className="container max-w-3xl py-10">
        <div className="text-center">
          <Badge variant={status.tone === "success" ? "success" : status.tone === "warning" ? "warning" : status.tone === "danger" ? "danger" : "muted"}>
            {status.label}
          </Badge>
          <h1 className="display mt-3 text-3xl sm:text-4xl">
            {booking.status === "PENDING_PAYMENT"
              ? "One step left."
              : booking.status === "CONFIRMED"
                ? "You're confirmed."
                : booking.status === "CANCELLED"
                  ? "This booking was cancelled."
                  : booking.status === "COMPLETED"
                    ? "Appointment complete."
                    : "This appointment was marked no-show."}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            {booking.status === "PENDING_PAYMENT"
              ? `Pay the ${formatInr(booking.depositInr)} deposit before ${formatInTimeZone(booking.paymentDueAt!, timezone, "h:mm a")} to keep ${time}.`
              : `Booking ref ${booking.publicToken.slice(0, 8).toUpperCase()}. Keep this link — you can open it any time.`}
          </p>
        </div>

        <Card className="mt-7 overflow-hidden">
          <div className="border-b bg-secondary/30 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Appointment</p>
                <p className="mt-1 font-display text-2xl">{booking.service.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">with {booking.staff.name} · {booking.service.durationMin} min</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{when}</p>
                <p className="text-xs text-muted-foreground">{time} – {endTime} IST</p>
              </div>
            </div>
          </div>

          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Ticket className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Customer</p>
                  <p className="font-medium">{booking.customer.name}</p>
                  <p className="text-xs text-muted-foreground">{booking.customer.phone}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Where</p>
                  <p className="font-medium">{business.name}</p>
                  <p className="text-xs text-muted-foreground">{business.address ?? business.city ?? "Address on request"}</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border bg-background/50 p-3.5">
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Total</dt>
                  <dd className="font-semibold tabular">{formatInr(booking.amountInr)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Deposit</dt>
                  <dd className="font-medium tabular">{formatInr(booking.depositInr)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t pt-2">
                  <dt className="text-muted-foreground">Paid</dt>
                  <dd className="font-semibold tabular">{paidLabel}</dd>
                </div>
              </dl>
            </div>
          </div>

          {needsPayment && checkout && (
            <div className="border-t p-5 sm:p-6">
              <BookingPayment
                slug={business.slug}
                token={booking.publicToken}
                depositInr={booking.depositInr}
                amountInr={booking.amountInr}
                checkout={checkout}
                brandColor={business.brandColor}
                businessName={business.name}
                serviceName={booking.service.name}
                customerName={booking.customer.name}
                customerPhone={booking.customer.phone}
                customerEmail={booking.customer.email}
              />
            </div>
          )}

          {(booking.status === "CONFIRMED" || booking.status === "COMPLETED") && (
            <div className="border-t bg-teal/[0.04] p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal/10 text-teal">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">You're on the calendar.</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    A confirmation is queued on WhatsApp, with reminders 24 hours and 2 hours before. Need to change it? Ask the assistant.
                  </p>
                </div>
              </div>
            </div>
          )}

          {booking.status === "CANCELLED" && (
            <div className="border-t bg-red-600/[0.03] p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-red-600/10 text-red-700">
                  <CalendarX2 className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">This slot has been released.</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {booking.cancellationReason ?? "The booking was cancelled."} You can book a new time whenever you're ready.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-5 sm:p-6">
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-teal" /> {business.refundPolicy}
            </p>
            <div className="flex gap-2">
              {booking.status !== "CANCELLED" && (
                <Button asChild variant="outline" size="sm">
                  <a href={`/api/public/bookings/${booking.publicToken}/ics`}><Download className="h-3.5 w-3.5" /> Add to calendar</a>
                </Button>
              )}
              <Button asChild size="sm">
                <Link href={`/b/${business.slug}`}><CalendarCheck2 className="h-3.5 w-3.5" /> Book again</Link>
              </Button>
            </div>
          </div>
        </Card>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {[
            { icon: Clock3, title: `Free cancellation until ${business.cancellationWindowHours}h before`, body: "Inside that window the deposit is non-refundable." },
            { icon: Sparkles, title: "Need a different time?", body: "Ask the assistant — it checks live availability and applies the policy." },
            { icon: MapPin, title: "Running late?", body: `Call ${business.phone}. The team can advise on the day.` },
          ].map((item) => (
            <Card key={item.title} className="p-4">
              <item.icon className="h-4 w-4 text-teal" />
              <p className="mt-2 text-xs font-semibold leading-snug">{item.title}</p>
              <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{item.body}</p>
            </Card>
          ))}
        </div>

        {paymentsMode() !== "live" && (
          <p className="mt-6 text-center text-[10px] text-muted-foreground">
            Test booking · No real payment was taken.
          </p>
        )}
      </div>

      <ChatWidget slug={business.slug} businessName={business.name} brandColor={business.brandColor} />
    </main>
  );
}
