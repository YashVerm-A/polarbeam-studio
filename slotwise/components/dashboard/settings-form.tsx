"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ExternalLink, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type SettingsTenant = {
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  brandColor: string;
  phone: string;
  email: string;
  address: string | null;
  city: string | null;
  slotIntervalMin: number;
  depositPercent: number;
  cancellationWindowHours: number;
  refundPolicy: string;
  whatsappDisplayPhone: string | null;
  timezone: string;
  faqs: { question: string; answer: string }[];
};

export function SettingsForm({ tenant }: { tenant: SettingsTenant }) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: tenant.name,
    tagline: tenant.tagline ?? "",
    description: tenant.description ?? "",
    brandColor: tenant.brandColor,
    phone: tenant.phone,
    email: tenant.email,
    address: tenant.address ?? "",
    city: tenant.city ?? "",
    slotIntervalMin: String(tenant.slotIntervalMin),
    depositPercent: String(tenant.depositPercent),
    cancellationWindowHours: String(tenant.cancellationWindowHours),
    refundPolicy: tenant.refundPolicy,
    whatsappDisplayPhone: tenant.whatsappDisplayPhone ?? "",
  });
  const [faqs, setFaqs] = useState(tenant.faqs.length > 0 ? tenant.faqs : [{ question: "", answer: "" }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/dashboard/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          slotIntervalMin: Number(form.slotIntervalMin),
          depositPercent: Number(form.depositPercent),
          cancellationWindowHours: Number(form.cancellationWindowHours),
          faqs: faqs.filter((faq) => faq.question.trim() && faq.answer.trim()),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not save settings.");
      toast.success("Settings saved — the booking page and assistant are updated");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="display text-3xl">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Branding, booking rules, deposit policy, and the FAQs the assistant is allowed to answer.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" type="button">
            <Link href={`/b/${tenant.slug}`} target="_blank"><ExternalLink className="h-4 w-4" /> Preview page</Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4" /> Save changes</>}
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-600/20 bg-red-600/[0.06] px-4 py-3 text-xs font-medium text-red-700">{error}</p>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Business profile</h2>
            <p className="text-[10px] text-muted-foreground">Shown on the public booking page, receipts, and WhatsApp templates.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settings-name">Business name</Label>
                <Input id="settings-name" value={form.name} onChange={(event) => set("name", event.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-tagline">Tagline</Label>
                <Input id="settings-tagline" value={form.tagline} onChange={(event) => set("tagline", event.target.value)} placeholder="Hair, colour & skin in Bandra" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="settings-description">Description</Label>
                <Textarea id="settings-description" value={form.description} onChange={(event) => set("description", event.target.value)} rows={3} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-phone">Phone</Label>
                <Input id="settings-phone" value={form.phone} onChange={(event) => set("phone", event.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-email">Email</Label>
                <Input id="settings-email" type="email" value={form.email} onChange={(event) => set("email", event.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-address">Address</Label>
                <Input id="settings-address" value={form.address} onChange={(event) => set("address", event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-city">City</Label>
                <Input id="settings-city" value={form.city} onChange={(event) => set("city", event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-brand">Brand colour</Label>
                <div className="flex gap-2">
                  <input
                    id="settings-brand"
                    type="color"
                    value={form.brandColor}
                    onChange={(event) => set("brandColor", event.target.value)}
                    className="h-11 w-12 rounded-lg border bg-card p-1"
                  />
                  <Input value={form.brandColor} onChange={(event) => set("brandColor", event.target.value)} className="flex-1 font-mono text-xs" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-whatsapp">WhatsApp display number</Label>
                <Input id="settings-whatsapp" value={form.whatsappDisplayPhone} onChange={(event) => set("whatsappDisplayPhone", event.target.value)} placeholder="+91 98765 43210" />
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold">Booking rules</h2>
            <p className="text-[10px] text-muted-foreground">These values drive slot generation, deposits, and refunds for new bookings.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="settings-interval">Slot interval (min)</Label>
                <Input id="settings-interval" type="number" min={5} max={60} value={form.slotIntervalMin} onChange={(event) => set("slotIntervalMin", event.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-deposit">Default deposit %</Label>
                <Input id="settings-deposit" type="number" min={0} max={100} value={form.depositPercent} onChange={(event) => set("depositPercent", event.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-window">Free cancellation (hours)</Label>
                <Input id="settings-window" type="number" min={0} max={168} value={form.cancellationWindowHours} onChange={(event) => set("cancellationWindowHours", event.target.value)} required />
              </div>
            </div>
            <div className="mt-3 space-y-1.5">
              <Label htmlFor="settings-refund">Refund policy</Label>
              <Textarea id="settings-refund" value={form.refundPolicy} onChange={(event) => set("refundPolicy", event.target.value)} rows={3} required minLength={10} />
              <p className="text-[10px] text-muted-foreground">Used verbatim in the booking flow, cancellation flow, and assistant answers.</p>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">FAQs for the assistant</h2>
                <p className="text-[10px] text-muted-foreground">The assistant only answers from these plus live business data.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFaqs((current) => [...current, { question: "", answer: "" }])}
              >
                <Plus className="h-3.5 w-3.5" /> Add FAQ
              </Button>
            </div>
            <div className="mt-3 space-y-2.5">
              {faqs.map((faq, index) => (
                <div key={index} className="rounded-xl border bg-background/50 p-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 space-y-2">
                      <Input
                        value={faq.question}
                        onChange={(event) =>
                          setFaqs((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, question: event.target.value } : item)))
                        }
                        placeholder="Do you have parking?"
                        aria-label={`FAQ ${index + 1} question`}
                      />
                      <Textarea
                        value={faq.answer}
                        onChange={(event) =>
                          setFaqs((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, answer: event.target.value } : item)))
                        }
                        placeholder="Yes — two bays behind the building."
                        rows={2}
                        aria-label={`FAQ ${index + 1} answer`}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setFaqs((current) => (current.length === 1 ? [{ question: "", answer: "" }] : current.filter((_, itemIndex) => itemIndex !== index)))}
                      aria-label={`Remove FAQ ${index + 1}`}
                      className="text-muted-foreground hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Public page</h2>
            <p className="mt-1 break-all rounded-lg bg-secondary/50 px-2.5 py-2 font-mono text-[10px]">/b/{tenant.slug}</p>
            <Button asChild variant="outline" size="sm" className="mt-3 w-full">
              <Link href={`/b/${tenant.slug}`} target="_blank"><ExternalLink className="h-3.5 w-3.5" /> Open booking page</Link>
            </Button>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold">Tenant details</h2>
            <dl className="mt-2.5 space-y-2 text-[11px]">
              <div className="flex justify-between gap-2 border-b pb-2">
                <dt className="text-muted-foreground">Slug</dt>
                <dd className="font-mono text-[10px]">{tenant.slug}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b pb-2">
                <dt className="text-muted-foreground">Timezone</dt>
                <dd className="font-medium">{tenant.timezone}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Currency</dt>
                <dd className="font-medium">INR (₹)</dd>
              </div>
            </dl>
            <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
              The slug and timezone are fixed for the demo. In production, the slug is chosen at onboarding and the timezone defaults to Asia/Kolkata.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold">Integrations</h2>
            <ul className="mt-2.5 space-y-2 text-[10px] leading-relaxed text-muted-foreground">
              <li><span className="font-semibold text-foreground">Payments:</span> mock UPI by default; Razorpay when PAYMENTS_MODE=live.</li>
              <li><span className="font-semibold text-foreground">WhatsApp:</span> mock sender by default; Cloud API when WHATSAPP_MODE=live.</li>
              <li><span className="font-semibold text-foreground">AI:</span> deterministic assistant by default; OpenAI-compatible or Anthropic when AI_PROVIDER is set.</li>
            </ul>
            <p className="mt-3 text-[10px] text-muted-foreground">See <code className="rounded bg-secondary px-1">.env.example</code> for the full list.</p>
          </Card>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4" /> Save changes</>}
        </Button>
      </div>
    </form>
  );
}
