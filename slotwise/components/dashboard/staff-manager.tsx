"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock3, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initials } from "@/lib/utils";
import { minutesLabel } from "@/lib/time";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type StaffRow = {
  id: string;
  name: string;
  title: string | null;
  bio: string | null;
  color: string;
  active: boolean;
  sortOrder: number;
  serviceIds: string[];
  hours: { dayOfWeek: number; startMinute: number; endMinute: number }[];
};

type DayHours = { enabled: boolean; start: string; end: string };

type FormState = {
  name: string;
  title: string;
  bio: string;
  color: string;
  active: boolean;
  sortOrder: string;
  serviceIds: string[];
  hours: DayHours[];
};

const defaultHours = (): DayHours[] =>
  DAYS.map((_, index) => ({
    enabled: index >= 1 && index <= 6,
    start: index === 6 ? "10:00" : "09:30",
    end: index === 6 ? "18:00" : "19:00",
  }));

const emptyForm = (): FormState => ({
  name: "",
  title: "",
  bio: "",
  color: "#0C6B5D",
  active: true,
  sortOrder: "0",
  serviceIds: [],
  hours: defaultHours(),
});

function toTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function toMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

function formFrom(staff: StaffRow): FormState {
  const hours = DAYS.map((_, day) => {
    const row = staff.hours.find((entry) => entry.dayOfWeek === day);
    return row
      ? { enabled: true, start: toTime(row.startMinute), end: toTime(row.endMinute) }
      : { enabled: false, start: "09:30", end: "19:00" };
  });
  return {
    name: staff.name,
    title: staff.title ?? "",
    bio: staff.bio ?? "",
    color: staff.color,
    active: staff.active,
    sortOrder: String(staff.sortOrder),
    serviceIds: staff.serviceIds,
    hours,
  };
}

export function StaffManager({
  staff,
  services,
}: {
  staff: StaffRow[];
  services: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startCreate() {
    setEditing(null);
    setForm(emptyForm());
    setError(null);
    setOpen(true);
  }

  function startEdit(member: StaffRow) {
    setEditing(member);
    setForm(formFrom(member));
    setError(null);
    setOpen(true);
  }

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleService(id: string) {
    setForm((current) => ({
      ...current,
      serviceIds: current.serviceIds.includes(id)
        ? current.serviceIds.filter((serviceId) => serviceId !== id)
        : [...current.serviceIds, id],
    }));
  }

  function setDay(day: number, patch: Partial<DayHours>) {
    setForm((current) => ({
      ...current,
      hours: current.hours.map((entry, index) => (index === day ? { ...entry, ...patch } : entry)),
    }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const hours = form.hours
        .map((entry, day) => ({
          dayOfWeek: day,
          startMinute: toMinutes(entry.start),
          endMinute: toMinutes(entry.end),
        }))
        .filter((entry, day) => form.hours[day]!.enabled && entry.endMinute > entry.startMinute);

      const response = await fetch("/api/dashboard/staff", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editing ? { id: editing.id } : {}),
          name: form.name,
          title: form.title,
          bio: form.bio,
          color: form.color,
          active: form.active,
          sortOrder: Number(form.sortOrder || 0),
          serviceIds: form.serviceIds,
          hours,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not save the team member.");
      toast.success(editing ? "Team member updated" : "Team member added");
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the team member.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(member: StaffRow) {
    if (!window.confirm(`Delete ${member.name}? Staff with bookings can only be deactivated.`)) return;
    try {
      const response = await fetch(`/api/dashboard/staff?id=${member.id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not delete the team member.");
      toast.success("Team member deleted");
      router.refresh();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not delete the team member.");
    }
  }

  async function toggleActive(member: StaffRow) {
    try {
      const response = await fetch("/api/dashboard/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: member.id,
          name: member.name,
          title: member.title ?? "",
          bio: member.bio ?? "",
          color: member.color,
          active: !member.active,
          sortOrder: member.sortOrder,
          serviceIds: member.serviceIds,
          hours: member.hours,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not update the team member.");
      toast.success(member.active ? "Hidden from booking page" : "Active again");
      router.refresh();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not update the team member.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={startCreate}><Plus className="h-4 w-4" /> Add team member</Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {staff.map((member) => (
          <div key={member.id} className="rounded-2xl border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="grid h-10 w-10 place-items-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: member.color }}
                >
                  {initials(member.name)}
                </span>
                <div>
                  <p className="text-sm font-semibold">{member.name}</p>
                  <p className="text-[10px] text-muted-foreground">{member.title ?? "Team member"}</p>
                </div>
              </div>
              <Badge variant={member.active ? "success" : "muted"}>{member.active ? "Active" : "Hidden"}</Badge>
            </div>

            <div className="mt-3 rounded-xl bg-secondary/40 p-2.5">
              <p className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Clock3 className="h-2.5 w-2.5" /> Weekly hours
              </p>
              <div className="mt-1.5 space-y-1">
                {member.hours.length === 0 ? (
                  <p className="text-[10px] text-muted-foreground">No hours set — not bookable yet.</p>
                ) : (
                  member.hours.map((row) => (
                    <div key={`${row.dayOfWeek}-${row.startMinute}`} className="flex justify-between text-[10px]">
                      <span className="text-muted-foreground">{DAYS[row.dayOfWeek]}</span>
                      <span className="font-medium tabular">{minutesLabel(row.startMinute)} – {minutesLabel(row.endMinute)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <p className="mt-2 text-[10px] text-muted-foreground">
              Offers {member.serviceIds.length} of {services.length} services
            </p>

            <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5">
              <Button variant="ghost" size="sm" onClick={() => toggleActive(member)}>
                {member.active ? "Hide" : "Activate"}
              </Button>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => startEdit(member)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(member)}
                  aria-label={`Delete ${member.name}`}
                  className="text-muted-foreground hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit team member" : "Add a team member"}</DialogTitle>
            <DialogDescription>
              Hours, services, and availability feed slot generation directly. Bookings keep their history if you hide someone.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="staff-name">Name</Label>
                <Input id="staff-name" value={form.name} onChange={(event) => set("name", event.target.value)} required placeholder="Aisha Khan" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-title">Title</Label>
                <Input id="staff-title" value={form.title} onChange={(event) => set("title", event.target.value)} placeholder="Senior stylist" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-bio">Bio</Label>
              <Textarea id="staff-bio" value={form.bio} onChange={(event) => set("bio", event.target.value)} rows={2} placeholder="Specialities, experience, languages." />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="staff-color">Calendar colour</Label>
                <div className="flex gap-2">
                  <input
                    id="staff-color"
                    type="color"
                    value={form.color}
                    onChange={(event) => set("color", event.target.value)}
                    className="h-10 w-12 rounded-lg border bg-card p-1"
                  />
                  <Input value={form.color} onChange={(event) => set("color", event.target.value)} className="flex-1 font-mono text-xs" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-sort">Sort order</Label>
                <Input id="staff-sort" type="number" min={0} max={999} value={form.sortOrder} onChange={(event) => set("sortOrder", event.target.value)} />
              </div>
              <label className="flex items-end gap-2 pb-2.5 text-xs">
                <input type="checkbox" checked={form.active} onChange={(event) => set("active", event.target.checked)} className="h-3.5 w-3.5 accent-ink" />
                Active on booking page
              </label>
            </div>

            <div>
              <p className="text-sm font-semibold">Services offered</p>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {services.map((service) => (
                  <label key={service.id} className="flex items-center gap-2 rounded-lg border bg-background/50 px-2.5 py-2 text-xs">
                    <input
                      type="checkbox"
                      checked={form.serviceIds.includes(service.id)}
                      onChange={() => toggleService(service.id)}
                      className="h-3.5 w-3.5 accent-ink"
                    />
                    {service.name}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold">Weekly hours</p>
              <p className="text-[10px] text-muted-foreground">One range per day. The generator subtracts buffers and existing bookings.</p>
              <div className="mt-2 space-y-1.5">
                {DAYS.map((day, index) => {
                  const entry = form.hours[index]!;
                  return (
                    <div key={day} className="flex items-center gap-2 rounded-lg border bg-background/50 px-2.5 py-1.5">
                      <label className="flex w-24 items-center gap-1.5 text-[11px] font-medium">
                        <input
                          type="checkbox"
                          checked={entry.enabled}
                          onChange={(event) => setDay(index, { enabled: event.target.checked })}
                          className="h-3.5 w-3.5 accent-ink"
                        />
                        {day}
                      </label>
                      <input
                        type="time"
                        value={entry.start}
                        disabled={!entry.enabled}
                        onChange={(event) => setDay(index, { start: event.target.value })}
                        className="h-8 rounded-md border bg-card px-2 text-[11px] tabular disabled:opacity-40"
                      />
                      <span className="text-[10px] text-muted-foreground">to</span>
                      <input
                        type="time"
                        value={entry.end}
                        disabled={!entry.enabled}
                        onChange={(event) => setDay(index, { end: event.target.value })}
                        className="h-8 rounded-md border bg-card px-2 text-[11px] tabular disabled:opacity-40"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-red-600/20 bg-red-600/[0.06] px-3 py-2 text-xs font-medium text-red-700">{error}</p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? "Save changes" : "Add team member"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
