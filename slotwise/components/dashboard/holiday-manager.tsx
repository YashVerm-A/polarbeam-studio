"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type HolidayRow = {
  id: string;
  label: string;
  reason: string | null;
  staffId: string | null;
  staffName: string | null;
};

export function HolidayManager({
  holidays,
  staff,
  todayKey,
}: {
  holidays: HolidayRow[];
  staff: { id: string; name: string }[];
  todayKey: string;
}) {
  const router = useRouter();
  const [dateKey, setDateKey] = useState(todayKey);
  const [staffId, setStaffId] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/dashboard/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateKey, staffId: staffId || undefined, reason: reason || undefined }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not add the holiday.");
      toast.success("Time off added — slots recalculated");
      setReason("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not add the holiday.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(holiday: HolidayRow) {
    if (!window.confirm(`Remove the day off on ${holiday.label}?`)) return;
    setDeleting(holiday.id);
    try {
      const response = await fetch(`/api/dashboard/holidays?id=${holiday.id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not remove the holiday.");
      toast.success("Day off removed");
      router.refresh();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not remove the holiday.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold"><CalendarOff className="h-4 w-4 text-clay" /> Add time off</h2>
        <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
          A business-wide holiday blocks every calendar. A staff holiday blocks only that person.
        </p>
        <form onSubmit={add} className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="holiday-date">Date</Label>
            <Input
              id="holiday-date"
              type="date"
              value={dateKey}
              min={todayKey}
              onChange={(event) => setDateKey(event.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="holiday-staff">Applies to</Label>
            <select
              id="holiday-staff"
              value={staffId}
              onChange={(event) => setStaffId(event.target.value)}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">The whole business</option>
              {staff.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="holiday-reason">Reason (optional)</Label>
            <Input
              id="holiday-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Diwali, training day, personal leave"
              maxLength={200}
            />
          </div>
          {error && (
            <p role="alert" className="rounded-xl border border-red-600/20 bg-red-600/[0.06] px-3 py-2 text-xs font-medium text-red-700">{error}</p>
          )}
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4" /> Add day off</>}
          </Button>
        </form>
      </div>

      <div className="rounded-2xl border bg-card">
        <div className="border-b bg-secondary/30 px-5 py-3.5">
          <h2 className="text-sm font-semibold">Upcoming time off</h2>
          <p className="text-[10px] text-muted-foreground">Newest first · slots are blocked immediately.</p>
        </div>
        {holidays.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <CalendarOff className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-2 text-sm font-semibold">No days off on the calendar</p>
            <p className="mt-1 text-xs text-muted-foreground">Add one when the team is away — customers won't see those slots.</p>
          </div>
        ) : (
          <ul className="divide-y">
            {holidays.map((holiday) => (
              <li key={holiday.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="w-32 shrink-0">
                  <p className="text-xs font-semibold">{holiday.label}</p>
                  <p className="text-[10px] text-muted-foreground">{holiday.staffName ?? "Whole business"}</p>
                </div>
                <p className="min-w-0 flex-1 text-xs text-muted-foreground">{holiday.reason ?? "No reason given"}</p>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(holiday)}
                  disabled={deleting === holiday.id}
                  aria-label={`Remove ${holiday.label}`}
                  className="text-muted-foreground hover:text-red-700"
                >
                  {deleting === holiday.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
