"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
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
import { formatInr } from "@/lib/utils";

export type ServiceRow = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  priceInr: number;
  depositPercent: number | null;
  active: boolean;
  sortOrder: number;
};

type FormState = {
  name: string;
  description: string;
  durationMin: string;
  bufferBeforeMin: string;
  bufferAfterMin: string;
  priceInr: string;
  depositPercent: string;
  active: boolean;
  sortOrder: string;
};

const empty: FormState = {
  name: "",
  description: "",
  durationMin: "45",
  bufferBeforeMin: "0",
  bufferAfterMin: "10",
  priceInr: "900",
  depositPercent: "",
  active: true,
  sortOrder: "0",
};

function formFrom(service: ServiceRow): FormState {
  return {
    name: service.name,
    description: service.description ?? "",
    durationMin: String(service.durationMin),
    bufferBeforeMin: String(service.bufferBeforeMin),
    bufferAfterMin: String(service.bufferAfterMin),
    priceInr: String(service.priceInr),
    depositPercent: service.depositPercent === null ? "" : String(service.depositPercent),
    active: service.active,
    sortOrder: String(service.sortOrder),
  };
}

export function ServiceManager({ services, defaultDepositPercent }: { services: ServiceRow[]; defaultDepositPercent: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceRow | null>(null);
  const [form, setForm] = useState<FormState>(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startCreate() {
    setEditing(null);
    setForm(empty);
    setError(null);
    setOpen(true);
  }

  function startEdit(service: ServiceRow) {
    setEditing(service);
    setForm(formFrom(service));
    setError(null);
    setOpen(true);
  }

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...(editing ? { id: editing.id } : {}),
        name: form.name,
        description: form.description,
        durationMin: Number(form.durationMin),
        bufferBeforeMin: Number(form.bufferBeforeMin || 0),
        bufferAfterMin: Number(form.bufferAfterMin || 0),
        priceInr: Number(form.priceInr),
        depositPercent: form.depositPercent === "" ? null : Number(form.depositPercent),
        active: form.active,
        sortOrder: Number(form.sortOrder || 0),
      };
      const response = await fetch("/api/dashboard/services", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not save the service.");
      toast.success(editing ? "Service updated" : "Service added");
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the service.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(service: ServiceRow) {
    if (!window.confirm(`Delete ${service.name}? Services with bookings can only be deactivated.`)) return;
    try {
      const response = await fetch(`/api/dashboard/services?id=${service.id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not delete the service.");
      toast.success("Service deleted");
      router.refresh();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not delete the service.");
    }
  }

  async function toggleActive(service: ServiceRow) {
    try {
      const response = await fetch("/api/dashboard/services", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: service.id,
          name: service.name,
          description: service.description ?? "",
          durationMin: service.durationMin,
          bufferBeforeMin: service.bufferBeforeMin,
          bufferAfterMin: service.bufferAfterMin,
          priceInr: service.priceInr,
          depositPercent: service.depositPercent,
          active: !service.active,
          sortOrder: service.sortOrder,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not update the service.");
      toast.success(service.active ? "Service hidden from booking page" : "Service is live again");
      router.refresh();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not update the service.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={startCreate}><Plus className="h-4 w-4" /> Add service</Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {services.map((service) => (
          <div key={service.id} className="rounded-2xl border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{service.name}</p>
                <p className="mt-0.5 line-clamp-2 min-h-[26px] text-[10px] leading-relaxed text-muted-foreground">
                  {service.description || "No description"}
                </p>
              </div>
              <Badge variant={service.active ? "success" : "muted"} className="shrink-0">
                {service.active ? "Live" : "Hidden"}
              </Badge>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-secondary/40 p-2.5 text-center">
              <div>
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Price</p>
                <p className="mt-0.5 text-xs font-semibold tabular">{formatInr(service.priceInr)}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Duration</p>
                <p className="mt-0.5 text-xs font-semibold tabular">{service.durationMin}m</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Deposit</p>
                <p className="mt-0.5 text-xs font-semibold tabular">
                  {service.depositPercent === null ? `${defaultDepositPercent}%` : `${service.depositPercent}%`}
                </p>
              </div>
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">
              Buffers: {service.bufferBeforeMin}m before · {service.bufferAfterMin}m after
            </p>
            <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5">
              <Button variant="ghost" size="sm" onClick={() => toggleActive(service)}>
                {service.active ? "Hide" : "Publish"}
              </Button>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => startEdit(service)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(service)}
                  aria-label={`Delete ${service.name}`}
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit service" : "Add a service"}</DialogTitle>
            <DialogDescription>
              Duration, buffers, price, and deposit drive the public booking page and the assistant.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="service-name">Name</Label>
              <Input id="service-name" value={form.name} onChange={(event) => set("name", event.target.value)} required placeholder="Haircut & finish" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="service-description">Description</Label>
              <Textarea id="service-description" value={form.description} onChange={(event) => set("description", event.target.value)} placeholder="What's included, who it's for." rows={2} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="service-duration">Duration (min)</Label>
                <Input id="service-duration" type="number" min={5} max={480} value={form.durationMin} onChange={(event) => set("durationMin", event.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-price">Price (₹)</Label>
                <Input id="service-price" type="number" min={0} value={form.priceInr} onChange={(event) => set("priceInr", event.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-deposit">Deposit %</Label>
                <Input id="service-deposit" type="number" min={0} max={100} value={form.depositPercent} onChange={(event) => set("depositPercent", event.target.value)} placeholder={`${defaultDepositPercent}`} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="service-buffer-before">Buffer before</Label>
                <Input id="service-buffer-before" type="number" min={0} max={120} value={form.bufferBeforeMin} onChange={(event) => set("bufferBeforeMin", event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-buffer-after">Buffer after</Label>
                <Input id="service-buffer-after" type="number" min={0} max={120} value={form.bufferAfterMin} onChange={(event) => set("bufferAfterMin", event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-sort">Sort order</Label>
                <Input id="service-sort" type="number" min={0} max={999} value={form.sortOrder} onChange={(event) => set("sortOrder", event.target.value)} />
              </div>
            </div>
            <label className="flex items-center gap-2 rounded-xl border bg-background/50 px-3 py-2.5 text-xs">
              <input type="checkbox" checked={form.active} onChange={(event) => set("active", event.target.checked)} className="h-3.5 w-3.5 accent-ink" />
              Show this service on the public booking page
            </label>

            {error && (
              <p role="alert" className="rounded-xl border border-red-600/20 bg-red-600/[0.06] px-3 py-2 text-xs font-medium text-red-700">{error}</p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? "Save changes" : "Add service"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
