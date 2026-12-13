import Link from "next/link";
import { CalendarDays, Download, Filter, Search } from "lucide-react";
import { BookingStatusControl } from "@/components/dashboard/booking-status-control";
import { BookingStatusBadge, PaymentBadge, RiskBadge } from "@/components/dashboard/badges";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireOwner } from "@/lib/auth-guard";
import { getTenantById, listBookings, listStaff } from "@/lib/repositories";
import { dateLabel, endOfDayUtc, startOfDayUtc, timeLabel, todayKey } from "@/lib/time";
import { formatInr } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Bookings" };

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: { date?: string; status?: string; staffId?: string; q?: string };
}) {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const today = todayKey(tenant.timezone);
  const date = searchParams.date || "";
  const status = searchParams.status || "ALL";
  const staffId = searchParams.staffId || "";
  const query = searchParams.q || "";

  const from = date ? startOfDayUtc(date, tenant.timezone) : startOfDayUtc(today, tenant.timezone);
  const to = date ? endOfDayUtc(date, tenant.timezone) : undefined;
  const statuses =
    status === "UPCOMING"
      ? (["PENDING_PAYMENT", "CONFIRMED"] as const)
      : status === "ALL"
        ? undefined
        : ([status] as ("PENDING_PAYMENT" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW")[]);

  const [bookings, staff] = await Promise.all([
    listBookings(tenant.id, {
      from,
      to,
      status: statuses ? [...statuses] : undefined,
      staffId: staffId || undefined,
      query: query || undefined,
      take: 300,
    }),
    listStaff(tenant.id),
  ]);

  const totalValue = bookings.reduce((sum, booking) => sum + booking.amountInr, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-3xl">Bookings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {bookings.length} {bookings.length === 1 ? "booking" : "bookings"}
            {date ? ` on ${date}` : " from today onward"} · {formatInr(totalValue)} total value
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/api/dashboard/bookings?date=${date || today}`} target="_blank">
            <Download className="h-4 w-4" /> API view
          </Link>
        </Button>
      </div>

      <Card className="p-3">
        <form method="GET" className="flex flex-wrap items-end gap-2.5" role="search" aria-label="Filter bookings">
          <label className="flex min-w-[160px] flex-1 flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Search</span>
            <span className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                name="q"
                defaultValue={query}
                placeholder="Name, phone, or booking ref"
                className="h-9 w-full rounded-xl border bg-background pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-ring"
              />
            </span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Date</span>
            <input
              type="date"
              name="date"
              defaultValue={date}
              className="h-9 rounded-xl border bg-background px-3 text-xs outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Status</span>
            <select
              name="status"
              defaultValue={status}
              className="h-9 rounded-xl border bg-background px-3 text-xs outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="ALL">All statuses</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="PENDING_PAYMENT">Awaiting deposit</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="COMPLETED">Completed</option>
              <option value="NO_SHOW">No-show</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Staff</span>
            <select
              name="staffId"
              defaultValue={staffId}
              className="h-9 max-w-[160px] rounded-xl border bg-background px-3 text-xs outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">Everyone</option>
              {staff.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </label>
          <Button type="submit" size="sm" className="h-9"><Filter className="h-3.5 w-3.5" /> Apply</Button>
          <Button asChild type="button" size="sm" variant="ghost" className="h-9">
            <Link href="/dashboard/bookings">Reset</Link>
          </Button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        {bookings.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-secondary text-muted-foreground">
              <CalendarDays className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-semibold">No bookings match these filters</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
              Try a different date or clear the status filter. New bookings from the public page and assistant appear here instantly.
            </p>
            <Button asChild size="sm" className="mt-4"><Link href="/dashboard/bookings">Clear filters</Link></Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b bg-secondary/30 text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">When</th>
                  <th className="px-3 py-2.5 font-semibold">Customer</th>
                  <th className="px-3 py-2.5 font-semibold">Service</th>
                  <th className="px-3 py-2.5 font-semibold">Staff</th>
                  <th className="px-3 py-2.5 font-semibold">Value</th>
                  <th className="px-3 py-2.5 font-semibold">Risk</th>
                  <th className="px-3 py-2.5 font-semibold">Payment</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {bookings.map((booking) => (
                  <tr key={booking.id} className="align-middle transition-colors hover:bg-secondary/20">
                    <td className="whitespace-nowrap px-5 py-3">
                      <p className="text-xs font-semibold tabular">{dateLabel(booking.startAt, tenant.timezone)}</p>
                      <p className="text-[10px] text-muted-foreground tabular">{timeLabel(booking.startAt, tenant.timezone)} · {booking.service.durationMin}m</p>
                    </td>
                    <td className="px-3 py-3">
                      <Link href={`/dashboard/customers/${booking.customerId}`} className="text-xs font-semibold hover:underline">
                        {booking.customer.name}
                      </Link>
                      <p className="text-[10px] text-muted-foreground">{booking.customer.phone}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-xs font-medium">{booking.service.name}</p>
                      <p className="text-[10px] text-muted-foreground">{booking.source.toLowerCase()}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: booking.staff.color }} />
                        {booking.staff.name}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-xs font-semibold tabular">{formatInr(booking.amountInr)}</p>
                      <p className="text-[10px] text-muted-foreground tabular">{booking.depositInr > 0 ? `${formatInr(booking.depositInr)} deposit` : "No deposit"}</p>
                    </td>
                    <td className="px-3 py-3"><RiskBadge level={booking.riskLevel} score={booking.riskScore} /></td>
                    <td className="px-3 py-3"><PaymentBadge status={booking.paymentStatus} /></td>
                    <td className="px-3 py-3"><BookingStatusBadge status={booking.status} /></td>
                    <td className="px-5 py-3 text-right">
                      <BookingStatusControl bookingId={booking.id} status={booking.status} customerName={booking.customer.name} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="text-[10px] text-muted-foreground">
        Showing up to 300 bookings. Dates and times are rendered in {tenant.timezone}. Booking references are on each customer receipt.
      </p>
    </div>
  );
}
