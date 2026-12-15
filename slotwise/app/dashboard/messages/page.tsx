import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import { MessageControls } from "@/components/dashboard/message-controls";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireOwner } from "@/lib/auth-guard";
import { getTenantById, listMessages } from "@/lib/repositories";
import { dateLabel, timeLabel } from "@/lib/time";

export const dynamic = "force-dynamic";

export const metadata = { title: "Messages" };

const STATUS_TABS = [
  { key: "ALL", label: "All" },
  { key: "QUEUED", label: "Queued" },
  { key: "SENT", label: "Sent" },
  { key: "MOCKED", label: "Mocked" },
  { key: "FAILED", label: "Failed" },
  { key: "CANCELLED", label: "Cancelled" },
];

const KIND_OPTIONS = [
  { key: "", label: "All kinds" },
  { key: "CONFIRMATION", label: "Confirmation" },
  { key: "REMINDER_24H", label: "24h reminder" },
  { key: "REMINDER_2H", label: "2h reminder" },
  { key: "REMINDER_EXTRA", label: "High-risk extra" },
  { key: "REVIEW_REQUEST", label: "Review request" },
  { key: "WINBACK", label: "Win-back" },
  { key: "AUTO_REPLY", label: "Assistant reply" },
  { key: "MANUAL", label: "Inbound / manual" },
];

const KIND_LABEL: Record<string, string> = Object.fromEntries(KIND_OPTIONS.map((entry) => [entry.key, entry.label]));

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: { status?: string; kind?: string };
}) {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const status = searchParams.status || "ALL";
  const kind = searchParams.kind || "";
  const messages = await listMessages(tenant.id, { kind: kind || undefined, take: 300 });
  const filtered = status === "ALL" ? messages : messages.filter((message) => message.status === status);

  const queued = messages.filter((message) => message.status === "QUEUED").length;
  const failed = messages.filter((message) => message.status === "FAILED").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-3xl">Messages</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {messages.length} logged · {queued} queued · {failed} failed · every message is stored even in mock mode.
          </p>
        </div>
        <MessageControls />
      </div>

      <Card className="p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1">
            {STATUS_TABS.map((tab) => {
              const active = status === tab.key;
              const params = new URLSearchParams();
              if (tab.key !== "ALL") params.set("status", tab.key);
              if (kind) params.set("kind", kind);
              const href = `/dashboard/messages${params.toString() ? `?${params.toString()}` : ""}`;
              return (
                <Link
                  key={tab.key}
                  href={href}
                  className={
                    active
                      ? "rounded-full bg-ink px-3 py-1.5 text-[11px] font-semibold text-cream"
                      : "rounded-full px-3 py-1.5 text-[11px] font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
          <form method="GET" className="flex items-center gap-2">
            {status !== "ALL" && <input type="hidden" name="status" value={status} />}
            <label htmlFor="kind" className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Kind</label>
            <select
              id="kind"
              name="kind"
              defaultValue={kind}
              className="h-8 rounded-lg border bg-background px-2.5 text-[11px] outline-none focus:ring-2 focus:ring-ring"
            >
              {KIND_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>{option.label}</option>
              ))}
            </select>
            <button type="submit" className="rounded-full border px-3 py-1.5 text-[11px] font-medium hover:bg-secondary">Filter</button>
          </form>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-secondary text-muted-foreground">
              <MessageSquareText className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-semibold">No messages in this view</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
              Create a booking to queue confirmation, 24-hour and 2-hour reminders, plus a review request. High-risk bookings also get an extra nudge.
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {filtered.map((message) => (
              <div key={message.id} className="flex flex-wrap items-start gap-3 px-5 py-3.5">
                <div className="w-20 shrink-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{KIND_LABEL[message.kind] ?? message.kind}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {message.direction === "INBOUND" ? "Inbound" : "Outbound"}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold">{message.customer?.name ?? "Unknown customer"}</p>
                    <Badge
                      variant={
                        message.status === "FAILED"
                          ? "danger"
                          : message.status === "QUEUED"
                            ? "warning"
                            : message.status === "CANCELLED"
                              ? "muted"
                              : "success"
                      }
                      className="text-[8px]"
                    >
                      {message.status.toLowerCase()}
                    </Badge>
                    {message.booking && (
                      <span className="text-[10px] text-muted-foreground">
                        {message.booking.service.name} · {dateLabel(message.booking.startAt, tenant.timezone)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-foreground/75">{message.body}</p>
                  {message.error && <p className="mt-1 text-[10px] text-red-700">{message.error}</p>}
                </div>
                <div className="shrink-0 text-right text-[10px] text-muted-foreground">
                  <p>{message.scheduledAt ? `Scheduled ${dateLabel(message.scheduledAt, tenant.timezone)} ${timeLabel(message.scheduledAt, tenant.timezone)}` : "No schedule"}</p>
                  <p>{message.sentAt ? `Sent ${dateLabel(message.sentAt, tenant.timezone)} ${timeLabel(message.sentAt, tenant.timezone)}` : "Not sent"}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <p className="text-[10px] leading-relaxed text-muted-foreground">
        Reminder delivery is driven by {" "}
        <code className="rounded bg-secondary px-1 py-0.5">GET /api/cron/messages</code> with the CRON_SECRET bearer token.
        When WhatsApp runs in mock mode, use “Send due now” instead. Mock sends are logged as MOCKED so the full lifecycle is visible.
      </p>
    </div>
  );
}
