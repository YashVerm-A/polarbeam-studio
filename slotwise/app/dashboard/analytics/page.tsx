import Link from "next/link";
import { ArrowUpRight, CalendarCheck2, IndianRupee, Repeat2, ShieldAlert, Users } from "lucide-react";
import { BookingsChart, PeakHoursChart, RevenueChart, ServiceMix } from "@/components/dashboard/analytics-charts";
import { Card } from "@/components/ui/card";
import { getTenantAnalytics } from "@/lib/analytics";
import { requireOwner } from "@/lib/auth-guard";
import { getTenantById } from "@/lib/repositories";
import { formatInr } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Analytics" };

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: { days?: string };
}) {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const days = searchParams.days === "90" ? 90 : 30;
  const analytics = await getTenantAnalytics(tenant.id, tenant.timezone, days);
  const totals = analytics.totals;

  const cards = [
    {
      label: "Revenue",
      value: formatInr(totals.revenue),
      hint: `${formatInr(totals.avgTicket)} average ticket`,
      icon: IndianRupee,
    },
    {
      label: "Bookings",
      value: String(totals.bookings),
      hint: `${totals.completed} completed · ${totals.cancelled} cancelled`,
      icon: CalendarCheck2,
    },
    {
      label: "Repeat-customer rate",
      value: `${totals.repeatRate}%`,
      hint: `${totals.repeatCustomers} of ${totals.uniqueCustomers} customers`,
      icon: Repeat2,
    },
    {
      label: "No-show rate",
      value: `${totals.noShowRate}%`,
      hint: `${totals.noShows} no-shows of ${totals.completed + totals.noShows} finished slots`,
      icon: ShieldAlert,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-3xl">Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {analytics.rangeLabel} · {totals.uniqueCustomers} unique customers · {tenant.timezone}
          </p>
        </div>
        <div className="flex rounded-full border bg-card p-0.5">
          {[30, 90].map((option) => (
            <Link
              key={option}
              href={`/dashboard/analytics?days=${option}`}
              className={
                days === option
                  ? "rounded-full bg-ink px-3.5 py-1.5 text-[11px] font-semibold text-cream"
                  : "rounded-full px-3.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              }
            >
              {option} days
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label} className="p-4">
            <div className="flex items-start justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{card.label}</p>
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-secondary text-foreground/60">
                <card.icon className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl tabular">{card.value}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">{card.hint}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Revenue trend</h2>
              <p className="text-[10px] text-muted-foreground">Captured payments and completed visits, by appointment date.</p>
            </div>
            <span className="flex items-center gap-1 text-[10px] font-medium text-teal">
              <ArrowUpRight className="h-3 w-3" /> {formatInr(totals.revenue)}
            </span>
          </div>
          <div className="mt-4">
            <RevenueChart data={analytics.daily} />
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Top services</h2>
              <p className="text-[10px] text-muted-foreground">By booking count in the period.</p>
            </div>
            <Users className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="mt-4">
            <ServiceMix data={analytics.services} />
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Bookings per day</h2>
          <p className="text-[10px] text-muted-foreground">Cancelled appointments excluded.</p>
          <div className="mt-4">
            <BookingsChart data={analytics.daily} />
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Peak hours</h2>
          <p className="text-[10px] text-muted-foreground">Confirmed and completed starts, in {tenant.timezone}.</p>
          <div className="mt-4">
            <PeakHoursChart data={analytics.hours} />
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold">How these numbers are calculated</h2>
        <div className="mt-3 grid gap-3 text-[11px] leading-relaxed text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
          <p><span className="font-semibold text-foreground">Revenue</span> counts fully paid bookings at amount, deposit-paid bookings at deposit, and completed visits at the balance due.</p>
          <p><span className="font-semibold text-foreground">Repeat rate</span> is the share of customers with two or more non-cancelled bookings in the window.</p>
          <p><span className="font-semibold text-foreground">No-show rate</span> uses no-shows over completed plus no-show visits, so future bookings do not distort it.</p>
          <p><span className="font-semibold text-foreground">Peak hours</span> bucket confirmed and completed start times into local hours from 8am to 9pm.</p>
        </div>
      </Card>
    </div>
  );
}
