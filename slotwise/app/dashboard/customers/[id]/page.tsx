import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Mail, Phone, ShieldAlert, Star, StickyNote } from "lucide-react";
import { BookingStatusBadge, PaymentBadge, RiskBadge } from "@/components/dashboard/badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireOwner } from "@/lib/auth-guard";
import { getCustomer, getCustomerInsights, getTenantById } from "@/lib/repositories";
import { dateLabel, timeLabel } from "@/lib/time";
import { formatInr, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({ params }: { params: { id: string } }) {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const customer = await getCustomer(tenant.id, params.id);
  if (!customer) notFound();

  const insights = await getCustomerInsights(tenant.id, customer.id);
  const spent = customer.bookings
    .filter((booking) => booking.status === "COMPLETED" || booking.paymentStatus === "PAID" || booking.paymentStatus === "DEPOSIT_PAID")
    .reduce((sum, booking) => {
      if (booking.paymentStatus === "PAID") return sum + booking.amountInr;
      if (booking.paymentStatus === "DEPOSIT_PAID") return sum + booking.depositInr;
      return booking.status === "COMPLETED" ? sum + booking.amountInr : sum;
    }, 0);
  const noShowRate = insights.total > 0 ? Math.round((insights.noShows / insights.total) * 100) : 0;

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/dashboard/customers"><ArrowLeft className="h-3.5 w-3.5" /> All customers</Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-ink text-lg font-bold text-cream">
            {initials(customer.name)}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="display text-3xl">{customer.name}</h1>
              <Badge variant={customer.optOut ? "danger" : "success"}>
                {customer.optOut ? "WhatsApp opted out" : "WhatsApp subscribed"}
              </Badge>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><Phone className="h-3 w-3" /> {customer.phone}</span>
              {customer.email && <span className="inline-flex items-center gap-1.5"><Mail className="h-3 w-3" /> {customer.email}</span>}
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3 w-3" /> Customer since {dateLabel(customer.createdAt, tenant.timezone, "d MMM yyyy")}
              </span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <a href={`https://wa.me/${customer.phone.replace(/[^\d]/g, "")}`} target="_blank" rel="noreferrer">
              WhatsApp customer
            </a>
          </Button>
          <Button asChild>
            <Link href="/dashboard/whatsapp">Simulate message</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: "Total bookings", value: String(insights.total), hint: `${insights.completed} completed` },
          { label: "Lifetime value", value: formatInr(spent), hint: "Captured or completed" },
          { label: "No-shows", value: String(insights.noShows), hint: `${noShowRate}% of bookings` },
          { label: "Last visit", value: insights.lastVisit ? dateLabel(insights.lastVisit, tenant.timezone, "d MMM") : "—", hint: insights.lastVisit ? dateLabel(insights.lastVisit, tenant.timezone, "yyyy") : "No visits yet" },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{stat.label}</p>
            <p className="mt-1.5 font-display text-2xl tabular">{stat.value}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">{stat.hint}</p>
          </Card>
        ))}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-hidden">
          <div className="border-b bg-secondary/30 px-5 py-3.5">
            <h2 className="text-sm font-semibold">Booking history</h2>
            <p className="text-[10px] text-muted-foreground">Every appointment, newest first.</p>
          </div>
          {customer.bookings.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-muted-foreground">No bookings yet.</p>
          ) : (
            <ul className="divide-y">
              {customer.bookings.map((booking) => (
                <li key={booking.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="w-24 shrink-0">
                    <p className="text-xs font-semibold tabular">{dateLabel(booking.startAt, tenant.timezone)}</p>
                    <p className="text-[10px] text-muted-foreground tabular">{timeLabel(booking.startAt, tenant.timezone)}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">{booking.service.name}</p>
                    <p className="truncate text-[10px] text-muted-foreground">with {booking.staff.name}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <RiskBadge level={booking.riskLevel} />
                    <PaymentBadge status={booking.paymentStatus} />
                    <BookingStatusBadge status={booking.status} />
                  </div>
                  <p className="w-20 text-right text-xs font-semibold tabular">{formatInr(booking.amountInr)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold"><ShieldAlert className="h-3.5 w-3.5 text-clay" /> No-show profile</h2>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="text-muted-foreground">No-show ratio</span>
                <span className="font-semibold tabular">{noShowRate}%</span>
              </div>
              <div className="flex items-center justify-between border-b pb-2">
                <span className="text-muted-foreground">Completed visits</span>
                <span className="font-semibold tabular">{insights.completed}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Risk treatment</span>
                <span className="font-medium">{noShowRate >= 30 ? "Deposit required" : "Standard policy"}</span>
              </div>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
              Risk is scored at booking time from history, lead time, slot, and deposit. A high score raises the minimum deposit to 20% and adds an extra reminder.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold"><StickyNote className="h-3.5 w-3.5" /> Notes</h2>
            <p className="mt-2 rounded-xl border bg-background/50 p-3 text-xs leading-relaxed text-muted-foreground">
              {customer.notes || "No notes on file. The customer can add preferences when booking."}
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold"><Star className="h-3.5 w-3.5 text-amber" /> Retention</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {insights.total >= 2
                ? `${customer.name.split(" ")[0]} is a repeat customer. Keep the cadence with a WhatsApp win-back after 45 quiet days.`
                : "First-time relationship. A review request goes out two hours after the first completed visit."}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
