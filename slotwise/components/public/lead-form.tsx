"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string };

type PlanOption = Option & { price: number; setup: number };

type FieldErrors = Record<string, string>;

export function LeadForm({
  plans,
  businessTypes,
  defaultPlan,
  whatsappLink,
  email,
}: {
  plans: PlanOption[];
  businessTypes: Option[];
  defaultPlan?: string;
  whatsappLink: string;
  email: string;
}) {
  const router = useRouter();
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [form, setForm] = useState({
    name: "",
    businessName: "",
    phone: "",
    email: "",
    city: "",
    businessType: "",
    locations: "1",
    plan: defaultPlan ?? "",
    message: "",
    consent: false,
    website: "",
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key as string]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[key as string];
        return next;
      });
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    setErrors({});

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          locations: Number(form.locations) || 1,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        details?: { path?: string; message?: string }[];
      };

      if (!response.ok) {
        const nextErrors: FieldErrors = {};
        for (const detail of data.details ?? []) {
          if (detail.path && detail.message) nextErrors[detail.path] = detail.message;
        }
        setErrors(nextErrors);
        setFormError(
          data.error ??
            "We could not save your request. Please check the form and try again, or WhatsApp us.",
        );
        setSaving(false);
        return;
      }

      setSubmitted(true);
      setSaving(false);
      router.refresh();
    } catch {
      setFormError("Network error. Please check your connection and try again, or WhatsApp us.");
      setSaving(false);
    }
  }

  if (submitted) {
    return (
      <Card className="p-6 sm:p-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-teal/10 text-teal">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <h2 className="display mt-5 text-3xl">Request received.</h2>
        <p className="mt-3 text-sm leading-relaxed text-foreground/70">
          Thanks, {form.name.split(" ")[0] || "there"}. We have your setup request for{" "}
          <strong>{form.businessName}</strong> and will reply on WhatsApp or email within one
          business day to schedule a 15-minute scoping call.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <a href={whatsappLink} target="_blank" rel="noreferrer">
              <MessageCircle className="h-4 w-4" /> Message us on WhatsApp
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={`mailto:${email}`}>{email}</a>
          </Button>
        </div>
        <p className="mt-5 text-xs text-muted-foreground">
          Want to see the product in the meantime?{" "}
          <a href="/b/demo-salon" className="font-medium text-foreground underline-offset-2 hover:underline">
            Try the live demo
          </a>
          .
        </p>
      </Card>
    );
  }

  const fieldClass = (key: string) =>
    errors[key] ? "border-red-500 focus-visible:ring-red-500" : undefined;

  return (
    <Card className="p-6 sm:p-8">
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="lead-name">Your name</Label>
            <Input
              id="lead-name"
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              className={fieldClass("name")}
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && <p className="text-xs text-red-700">{errors.name}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lead-business">Business name</Label>
            <Input
              id="lead-business"
              name="businessName"
              autoComplete="organization"
              required
              minLength={2}
              maxLength={100}
              value={form.businessName}
              onChange={(event) => update("businessName", event.target.value)}
              className={fieldClass("businessName")}
              aria-invalid={Boolean(errors.businessName)}
            />
            {errors.businessName && <p className="text-xs text-red-700">{errors.businessName}</p>}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="lead-phone">WhatsApp phone number</Label>
            <Input
              id="lead-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              placeholder="+91 98765 43210"
              value={form.phone}
              onChange={(event) => update("phone", event.target.value)}
              className={fieldClass("phone")}
              aria-invalid={Boolean(errors.phone)}
            />
            {errors.phone && <p className="text-xs text-red-700">{errors.phone}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lead-email">
              Email <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="lead-email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => update("email", event.target.value)}
              className={fieldClass("email")}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email && <p className="text-xs text-red-700">{errors.email}</p>}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="lead-city">
              City <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="lead-city"
              name="city"
              autoComplete="address-level2"
              maxLength={80}
              value={form.city}
              onChange={(event) => update("city", event.target.value)}
              className={fieldClass("city")}
            />
            {errors.city && <p className="text-xs text-red-700">{errors.city}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lead-type">Business type</Label>
            <select
              id="lead-type"
              name="businessType"
              value={form.businessType}
              onChange={(event) => update("businessType", event.target.value)}
              className={cn(
                "flex h-11 w-full rounded-xl border border-input bg-card px-3.5 py-2 text-[15px] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                fieldClass("businessType"),
              )}
            >
              <option value="">Select…</option>
              {businessTypes.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.businessType && <p className="text-xs text-red-700">{errors.businessType}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lead-locations">Locations</Label>
            <Input
              id="lead-locations"
              name="locations"
              type="number"
              inputMode="numeric"
              min={1}
              max={20}
              value={form.locations}
              onChange={(event) => update("locations", event.target.value)}
              className={fieldClass("locations")}
              aria-invalid={Boolean(errors.locations)}
            />
            {errors.locations && <p className="text-xs text-red-700">{errors.locations}</p>}
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium leading-none">Plan</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {plans.map((plan) => {
              const selected = form.plan === plan.value;
              return (
                <label
                  key={plan.value}
                  className={cn(
                    "flex cursor-pointer flex-col gap-1 rounded-xl border px-3.5 py-3 transition-colors",
                    selected
                      ? "border-clay bg-clay/[0.06] ring-1 ring-clay"
                      : "border-input bg-card hover:border-foreground/30",
                  )}
                >
                  <input
                    type="radio"
                    name="plan"
                    value={plan.value}
                    checked={selected}
                    onChange={() => update("plan", plan.value)}
                    className="sr-only"
                  />
                  <span className="text-sm font-semibold">{plan.label}</span>
                  <span className="text-[11px] text-muted-foreground">
                    ₹{plan.price.toLocaleString("en-IN")}/mo · ₹{plan.setup.toLocaleString("en-IN")} setup
                  </span>
                </label>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => update("plan", "")}
            className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Not sure yet — recommend a plan on the call
          </button>
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="lead-message">
            Anything we should know?{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="lead-message"
            name="message"
            maxLength={1000}
            placeholder="Services, staff count, current booking tool, WhatsApp/Razorpay needs…"
            value={form.message}
            onChange={(event) => update("message", event.target.value)}
            className={fieldClass("message")}
          />
          {errors.message && <p className="text-xs text-red-700">{errors.message}</p>}
        </div>

        {/* Honeypot — hidden from people and assistive tech */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="lead-website">Website</label>
          <input
            id="lead-website"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(event) => update("website", event.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <label className="flex items-start gap-2.5 text-xs leading-relaxed text-foreground/70">
            <input
              type="checkbox"
              name="consent"
              required
              checked={form.consent}
              onChange={(event) => update("consent", event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-input accent-clay"
              aria-invalid={Boolean(errors.consent)}
            />
            <span>
              I agree to be contacted about my setup request and accept the{" "}
              <a href="/privacy" className="font-medium text-foreground underline underline-offset-2">
                privacy policy
              </a>
              .
            </span>
          </label>
          {errors.consent && <p className="text-xs text-red-700">{errors.consent}</p>}
        </div>

        {formError && (
          <p
            role="alert"
            className="rounded-xl border border-red-600/20 bg-red-600/[0.06] px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {formError}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button type="submit" size="lg" disabled={saving} data-testid="lead-submit">
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Sending…
              </>
            ) : (
              <>
                Send setup request <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-teal" /> No payment now. We reply within one
            business day.
          </p>
        </div>
      </form>
    </Card>
  );
}
