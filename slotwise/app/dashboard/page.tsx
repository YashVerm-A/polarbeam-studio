import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  CalendarDays,
  Clock3,
  MessageSquareText,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { BookingStatusBadge, PaymentBadge, RiskBadge } from "@/components/dashboard/badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getTodaySnapshot } from "@/lib/analytics";
import { requireOwner } from "@/lib/auth-guard";
import { listMessages, getTenantById } from "@/lib/repositories";
import { dateLabel, longDateLabel, timeLabel } from "@/lib/time";
import { formatInr } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Today" };

export default async function TodayPage() {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const [snapshot, messages] = await Promise.all([
    getTodaySnapshot(tenant.id, tenant.timezone),
    listMessages(tenant.id, { take: 6 }),
  ]);

  const active = snapshot.bookings.filter((booking) => booking.status !== "CANCELLED");
  const highRisk = active.filter((booking) => booking.riskLevel === "HIGH");
  const pending = active.filter((booking) => booking.status === "PENDING_PAYMENT");
  const deposits = active.reduce(
    (sum, booking) =>
      booking.paymentStatus === "DEPOSIT_PAID" || booking.paymentStatus === "PAID"
        ? sum + (booking.paymentStatus === "PAID" ? booking.amountInr : booking.depositInr)
        : sum,
    0,
  );
  const completed = active.filter((booking) => booking.status === "COMPLETED");
  const now = new Date();
  const nextUp = active.find((booking) => booking.startAt.getTime() >= now.getTime());

  const stats = [
    {
      label: "Today's bookings",
      value: String(active.length),
      hint: `${completed.length} completed · ${pending.length} awaiting payment`,
      icon: CalendarDays,
    },
    {
      label: "Revenue booked",
      value: formatInr(snapshot.revenue),
      hint: "Completed and prepaid today",
      icon: Banknote,
    },
    {
      label: "Deposits collected",
      value: formatInr(deposits),
      hint: "Mock payments included",
      icon: TrendingUp,
    },
    {
      label: "High-risk visits",
      value: String(highRisk.length),
      hint: highRisk.length > 0 ? "Extra reminder queued" : "All looking steady",
      icon: ShieldAlert,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Today at {tenant.name}</p>
          <h1 className="display mt-1.5 text-3xl sm:text-4xl">{longDateLabel(now, tenant.timezone)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {active.length === 0
              ? "The calendar is clear. Share the booking page to fill it."
              : `${active.length} appointments, ${formatInr(snapshot.revenue)} on the books.`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href={`/dashboard/bookings?date=${snapshot.today}`}>All bookings <ArrowRight className="h-4 w-4" /></Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/whatsapp"><MessageSquareText className="h-4 w-4" /> Test assistant</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-4">
            <div className="flex items-start justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{stat.label}</p>
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-secondary text-foreground/60">
                <stat.icon className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl tabular">{stat.value}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">{stat.hint}</p>
          </Card>
        ))}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-secondary/30 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold">Today's calendar</h2>
              <p className="text-[10px] text-muted-foreground">Sorted by start time · Asia/Kolkata</p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/dashboard/bookings?date=${snapshot.today}`}>Open bookings <ArrowRight className="h-3.5 w-3.5" /></Link>
            </Button>
          </div>

          {active.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-secondary text-muted-foreground">
                <CalendarDays className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-semibold">No appointments today</p>
              <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">
                Try the WhatsApp simulator to create one, or book through the public page.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href={`/b/${tenant.slug}`} target="_blank">Open booking page</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/dashboard/whatsapp">Use simulator</Link>
                </Button>
              </div>
            </div>
          ) : (
            <ul className="divide-y">
              {active.map((booking) => {
                const isNext = nextUp?.id === booking.id;
                return (
                  <li key={booking.id} className={isNext ? "bg-teal/[0.035]" : undefined}>
                    <div className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                      <div className="w-14 shrink-0">
                        <p className="text-sm font-semibold tabular">{timeLabel(booking.startAt, tenant.timezone)}</p>
                        <p className="text-[10px] text-muted-foreground">{booking.service.durationMin} min</p>
                      </div>
                      <span
                        className="h-9 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: booking.staff.color }}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                          {booking.customer.name}
                          {isNext && <Badge variant="outline" className="text-[8px]">UP NEXT</Badge>}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {booking.service.name} · {booking.staff.name}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <RiskBadge level={booking.riskLevel} score={booking.riskScore} />
                        <PaymentBadge status={booking.paymentStatus} />
                        <BookingStatusBadge status={booking.status} />
                      </div>
                      <div className="hidden text-right sm:block">
                        <p className="text-sm font-semibold tabular">{formatInr(booking.amountInr)}</p>
                        <Link
                          href={`/b/${tenant.slug}/confirm/${booking.publicToken}`}
                          target="_blank"
                          className="text-[10px] text-muted-foreground hover:text-foreground"
                        >
                          View receipt
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="h-3.5 w-3.5 text-clay" /> Needs a nudge
            </h2>
            {pending.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed bg-background/50 px-3 py-4 text-xs leading-relaxed text-muted-foreground">
                No pending deposits. High-risk bookings automatically ask for at least a 20% deposit.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {pending.map((booking) => (
                  <li key={booking.id} className="rounded-xl border bg-background/50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{booking.customer.name}</p>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {timeLabel(booking.startAt, tenant.timezone)} · {booking.service.name}
                        </p>
                      </div>
                      <p className="text-xs font-semibold tabular">{formatInr(booking.depositInr)}</p>
                    </div>
                    <Link
                      href={`/b/${tenant.slug}/confirm/${booking.publicToken}`}
                      target="_blank"
                      className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium text-teal hover:underline"
                    >
                      Send payment link <ArrowRight className="h-2.5 w-2.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <Clock3 className="h-3.5 w-3.5" /> Next up
              </h2>
              <Link href="/dashboard/bookings" className="text-[10px] font-medium text-muted-foreground hover:text-foreground">See all</Link>
            </div>
            {nextUp ? (
              <div className="mt-3 rounded-xl border bg-secondary/30 p-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-cream">
                    <UserRound className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{nextUp.customer.name}</p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {nextUp.service.name} with {nextUp.staff.name}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-[11px]">
                  <span className="text-muted-foreground">{dateLabel(nextUp.startAt, tenant.timezone)}</span>
                  <span className="font-semibold tabular">{timeLabel(nextUp.startAt, tenant.timezone)}</span>
                </div>
                <div className="mt-2 flex gap-1.5">
                  <RiskBadge level={nextUp.riskLevel} score={nextUp.riskScore} />
                  <PaymentBadge status={nextUp.paymentStatus} />
                </div>
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed bg-background/50 px-3 py-4 text-xs text-muted-foreground">
                Nothing left today. Tomorrow's reminders are already queued.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <MessageSquareText className="h-3.5 w-3.5" /> Message log
              </h2>
              <Link href="/dashboard/messages" className="text-[10px] font-medium text-muted-foreground hover:text-foreground">Open</Link>
            </div>
            {messages.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed bg-background/50 px-3 py-4 text-xs text-muted-foreground">
                No messages yet. Confirm a booking to queue the lifecycle.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {messages.slice(0, 5).map((message) => (
                  <li key={message.id} className="border-b pb-2 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] font-semibold">
                        {message.customer?.name ?? "Unknown customer"}
                      </p>
                      <Badge variant={message.status === "FAILED" ? "danger" : message.status === "QUEUED" ? "warning" : "muted"} className="text-[8px]">
                        {message.status.toLowerCase()}
                      </Badge>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">{message.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
