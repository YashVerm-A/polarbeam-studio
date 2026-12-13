"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { addDaysToKey } from "@/lib/time";
import { formatInTimeZone } from "date-fns-tz";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  CreditCard,
  Download,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatInr } from "@/lib/utils";
import { toast } from "sonner";

export type WizardBusiness = {
  slug: string;
  name: string;
  brandColor: string;
  timezone: string;
  depositPercent: number;
  cancellationWindowHours: number;
  refundPolicy: string;
  address: string | null;
  phone: string;
};

export type WizardService = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceInr: number;
  depositPercent: number;
};

export type WizardStaff = {
  id: string;
  name: string;
  title: string | null;
  color: string;
  serviceIds: string[];
};

type Slot = { startAt: string; endAt: string; staffId: string; staffName: string };

type PublicBooking = {
  id: string;
  token: string;
  startAt: string;
  endAt: string;
  status: string;
  amountInr: number;
  depositInr: number;
  paymentStatus: string;
  paymentDueAt: string | null;
  customer: { name: string; phone: string };
  service: { name: string; durationMin: number };
  staff: { name: string };
};

type Checkout = {
  provider: "MOCK" | "RAZORPAY";
  amountInr: number;
  orderId?: string;
  keyId?: string;
  bookingToken: string;
};

type Step = "service" | "staff" | "time" | "details" | "payment" | "done";

const STEP_ORDER: { key: Step; label: string }[] = [
  { key: "service", label: "Service" },
  { key: "staff", label: "Staff" },
  { key: "time", label: "Time" },
  { key: "details", label: "Details" },
];

function dayOptions(todayKey: string, count = 12) {
  return Array.from({ length: count }, (_, index) => {
    const key = addDaysToKey(todayKey, index);
    const date = new Date(`${key}T12:00:00.000Z`);
    return {
      key,
      weekday: formatInTimeZone(date, "UTC", "EEE"),
      day: formatInTimeZone(date, "UTC", "d"),
      month: formatInTimeZone(date, "UTC", "MMM"),
    };
  });
}

function minutesOfDay(iso: string, timezone: string) {
  const label = formatInTimeZone(new Date(iso), timezone, "H");
  return Number(label) * 60 + Number(formatInTimeZone(new Date(iso), timezone, "m"));
}

function groupSlots(slots: Slot[], timezone: string) {
  const groups = [
    { label: "Morning", slots: [] as Slot[] },
    { label: "Afternoon", slots: [] as Slot[] },
    { label: "Evening", slots: [] as Slot[] },
  ];
  for (const slot of slots) {
    const minutes = minutesOfDay(slot.startAt, timezone);
    if (minutes < 12 * 60) groups[0].slots.push(slot);
    else if (minutes < 17 * 60) groups[1].slots.push(slot);
    else groups[2].slots.push(slot);
  }
  return groups.filter((group) => group.slots.length > 0);
}

export function BookingWizard({
  business,
  services,
  staff,
  todayKey,
}: {
  business: WizardBusiness;
  services: WizardService[];
  staff: WizardStaff[];
  todayKey: string;
}) {
  const [step, setStep] = useState<Step>("service");
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [dateKey, setDateKey] = useState(todayKey);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", notes: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [booking, setBooking] = useState<PublicBooking | null>(null);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [requiresPayment, setRequiresPayment] = useState(false);
  const [paying, setPaying] = useState(false);

  const selectedService = useMemo(
    () => services.find((service) => service.id === serviceId) ?? null,
    [serviceId, services],
  );
  const availableStaff = useMemo(
    () => (serviceId ? staff.filter((member) => member.serviceIds.includes(serviceId)) : []),
    [serviceId, staff],
  );
  const selectedStaff = useMemo(() => staff.find((member) => member.id === staffId) ?? null, [staffId, staff]);
  const days = useMemo(() => dayOptions(todayKey), [todayKey]);

  useEffect(() => {
    if (step !== "time" || !serviceId) return;
    let cancelled = false;
    setSlotsLoading(true);
    setSlotsError(null);
    const params = new URLSearchParams({ slug: business.slug, serviceId, date: dateKey });
    if (staffId) params.set("staffId", staffId);

    fetch(`/api/public/availability?${params.toString()}`)
      .then(async (response) => {
        const data = (await response.json()) as { slots?: Slot[]; error?: string };
        if (cancelled) return;
        if (!response.ok) throw new Error(data.error ?? "Could not load availability.");
        setSlots(data.slots ?? []);
      })
      .catch((error: unknown) => {
        if (!cancelled) setSlotsError(error instanceof Error ? error.message : "Could not load availability.");
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [step, serviceId, staffId, dateKey, business.slug, refreshKey]);

  function chooseService(service: WizardService) {
    setServiceId(service.id);
    setSelectedSlot(null);
    setSlots([]);
    if (staffId && !staff.find((member) => member.id === staffId)?.serviceIds.includes(service.id)) {
      setStaffId(null);
    }
    setStep("staff");
  }

  function chooseStaff(id: string | null) {
    setStaffId(id);
    setSelectedSlot(null);
    setStep("time");
  }

  function chooseDate(key: string) {
    setDateKey(key);
    setSelectedSlot(null);
  }

  function validateDetails() {
    if (form.name.trim().length < 2) return "Please enter your name.";
    const digits = form.phone.replace(/[^\d]/g, "").replace(/^(91|\+91)/, "");
    if (!/^[6-9]\d{9}$/.test(digits)) return "Enter a valid 10-digit Indian mobile number.";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return "Enter a valid email address or leave it blank.";
    return null;
  }

  async function submitDetails(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedService || !selectedSlot) return;
    const validation = validateDetails();
    if (validation) {
      setFormError(validation);
      return;
    }
    setFormError(null);
    setSubmitError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/public/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: business.slug,
          serviceId: selectedService.id,
          staffId: selectedSlot.staffId,
          startAt: selectedSlot.startAt,
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || undefined,
          notes: form.notes.trim() || undefined,
        }),
      });
      const data = (await response.json()) as {
        booking?: PublicBooking;
        checkout?: Checkout;
        requiresPayment?: boolean;
        error?: string;
      };
      if (!response.ok || !data.booking) {
        if (response.status === 409) {
          setSubmitError("That slot was just taken. Please pick another time.");
          setSelectedSlot(null);
          setStep("time");
          setRefreshKey((key) => key + 1);
          return;
        }
        throw new Error(data.error ?? "Could not create the booking.");
      }
      setBooking(data.booking);
      setCheckout(data.checkout ?? null);
      setRequiresPayment(Boolean(data.requiresPayment));
      setStep(data.requiresPayment ? "payment" : "done");
      if (!data.requiresPayment) toast.success("Booking confirmed");
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Could not create the booking.");
    } finally {
      setSubmitting(false);
    }
  }

  async function pay(options: { payFull?: boolean } = {}) {
    if (!booking) return;
    setPaying(true);
    setSubmitError(null);
    try {
      const response = await fetch(`/api/public/bookings/${booking.token}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "MOCK", payFull: Boolean(options.payFull) }),
      });
      const data = (await response.json()) as { booking?: PublicBooking; error?: string };
      if (!response.ok || !data.booking) throw new Error(data.error ?? "Payment could not be completed.");
      setBooking(data.booking);
      setStep("done");
      toast.success(options.payFull ? "Full payment captured (mock)" : "Deposit captured (mock)");
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Payment could not be completed.");
    } finally {
      setPaying(false);
    }
  }

  async function payWithRazorpay() {
    if (!booking || !checkout?.orderId || !checkout.keyId) {
      setSubmitError("Razorpay is not configured for this booking.");
      return;
    }
    const win = window as unknown as {
      Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
    };
    if (!win.Razorpay) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Could not load Razorpay checkout."));
        document.body.appendChild(script);
      }).catch((error: Error) => setSubmitError(error.message));
      if (!win.Razorpay) return;
    }

    const instance = new win.Razorpay({
      key: checkout.keyId,
      amount: checkout.amountInr * 100,
      currency: "INR",
      name: business.name,
      description: selectedService?.name ?? "Appointment",
      order_id: checkout.orderId,
      prefill: { name: form.name, contact: form.phone, email: form.email },
      theme: { color: business.brandColor },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        setPaying(true);
        try {
          const result = await fetch(`/api/public/bookings/${booking.token}/pay`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              provider: "RAZORPAY",
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });
          const data = (await result.json()) as { booking?: PublicBooking; error?: string };
          if (!result.ok || !data.booking) throw new Error(data.error ?? "Payment verification failed.");
          setBooking(data.booking);
          setStep("done");
        } catch (error) {
          setSubmitError(error instanceof Error ? error.message : "Payment verification failed.");
        } finally {
          setPaying(false);
        }
      },
    });
    instance.open();
  }

  function reset() {
    setStep("service");
    setServiceId(null);
    setStaffId(null);
    setDateKey(todayKey);
    setSlots([]);
    setSelectedSlot(null);
    setForm({ name: "", phone: "", email: "", notes: "" });
    setBooking(null);
    setCheckout(null);
    setRequiresPayment(false);
    setFormError(null);
    setSubmitError(null);
  }

  const activeIndex = STEP_ORDER.findIndex((item) => item.key === step);
  const slotGroups = groupSlots(slots, business.timezone);
  const selectedTime = selectedSlot
    ? `${formatInTimeZone(new Date(selectedSlot.startAt), business.timezone, "EEE, d MMM")} · ${formatInTimeZone(
        new Date(selectedSlot.startAt),
        business.timezone,
        "h:mm a",
      )}`
    : null;

  return (
    <div className="overflow-hidden rounded-[24px] border bg-card shadow-[0_20px_60px_-35px_rgba(25,21,16,0.4)]">
      <div className="border-b bg-secondary/35 px-5 py-4 sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Book an appointment</p>
            <p className="mt-1 text-sm font-medium text-foreground/70">
              {step === "done" ? "You're all set" : selectedService ? selectedService.name : "Choose a service to begin"}
            </p>
          </div>
          <div className="flex items-center gap-1" aria-label="Booking progress">
            {STEP_ORDER.map((item, index) => {
              const complete = step === "done" || step === "payment" || activeIndex > index;
              const active = item.key === step;
              return (
                <div key={item.key} className="flex items-center gap-1">
                  <span
                    className={cn(
                      "grid h-6 w-6 place-items-center rounded-full border text-[10px] font-semibold transition-colors",
                      complete
                        ? "border-transparent bg-ink text-cream"
                        : active
                          ? "border-ink bg-card text-ink"
                          : "border-foreground/15 bg-card text-muted-foreground",
                    )}
                    aria-current={active ? "step" : undefined}
                  >
                    {complete && !active ? <Check className="h-3 w-3" /> : index + 1}
                  </span>
                  {index < STEP_ORDER.length - 1 && <span className="h-px w-3 bg-foreground/15" />}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-7">
        {step === "service" && (
          <div>
            <h2 className="display text-2xl sm:text-[26px]">What can we do for you?</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Pick a service. Durations and prices are live.</p>
            <div className="mt-5 space-y-2.5">
              {services.map((service) => (
                <button
                  key={service.id}
                  type="button"
                  data-testid="service-option"
                  onClick={() => chooseService(service)}
                  className="group flex w-full items-center gap-3 rounded-2xl border bg-background/40 p-4 text-left transition-all hover:border-foreground/30 hover:bg-background"
                >
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold text-white"
                    style={{ backgroundColor: business.brandColor }}
                  >
                    {service.name.slice(0, 1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{service.name}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {service.durationMin} min{service.description ? ` · ${service.description}` : ""}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-semibold tabular">{formatInr(service.priceInr)}</span>
                    {service.depositPercent > 0 && (
                      <span className="mt-0.5 block text-[10px] text-muted-foreground">
                        {formatInr(Math.round((service.priceInr * service.depositPercent) / 100))} deposit
                      </span>
                    )}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          </div>
        )}

        {step === "staff" && selectedService && (
          <div>
            <button type="button" onClick={() => setStep("service")} className="mb-4 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-3.5 w-3.5" /> Change service
            </button>
            <h2 className="display text-2xl sm:text-[26px]">Who would you like?</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {selectedService.name} · {selectedService.durationMin} min · {formatInr(selectedService.priceInr)}
            </p>
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                data-testid="staff-option-any"
                onClick={() => chooseStaff(null)}
                className="flex w-full items-center gap-3 rounded-2xl border bg-background/40 p-4 text-left transition-all hover:border-foreground/30 hover:bg-background"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-cream">
                  <Users className="h-4 w-4" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold">Any available</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">Fastest option — we'll match you with the first open slot.</span>
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
              {availableStaff.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  data-testid="staff-option"
                  onClick={() => chooseStaff(member.id)}
                  className="flex w-full items-center gap-3 rounded-2xl border bg-background/40 p-4 text-left transition-all hover:border-foreground/30 hover:bg-background"
                >
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: member.color }}
                  >
                    {member.name.split(" ").slice(0, 2).map((part) => part[0]).join("")}
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold">{member.name}</span>
                    {member.title && <span className="mt-0.5 block text-xs text-muted-foreground">{member.title}</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
              ))}
              {availableStaff.length === 0 && (
                <div className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
                  No staff are assigned to this service yet. Choose “Any available” or contact the business.
                </div>
              )}
            </div>
          </div>
        )}

        {step === "time" && selectedService && (
          <div>
            <button type="button" onClick={() => setStep("staff")} className="mb-4 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-3.5 w-3.5" /> Change staff
            </button>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="display text-2xl sm:text-[26px]">Pick a time.</h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {selectedService.name} with {selectedStaff?.name ?? "any available staff"}.
                </p>
              </div>
              <Badge variant="outline" className="gap-1"><Clock3 className="h-3 w-3" /> {selectedService.durationMin} min</Badge>
            </div>

            <div className="mt-5 -mx-1 flex gap-2 overflow-x-auto px-1 pb-2 no-scrollbar" role="group" aria-label="Choose date">
              {days.map((day) => {
                const active = day.key === dateKey;
                return (
                  <button
                    key={day.key}
                    type="button"
                    data-testid="date-option"
                    aria-pressed={active}
                    onClick={() => chooseDate(day.key)}
                    className={cn(
                      "min-w-[62px] shrink-0 rounded-xl border px-2 py-2.5 text-center transition-colors",
                      active ? "border-transparent text-white" : "bg-background/50 hover:border-foreground/30",
                    )}
                    style={active ? { backgroundColor: business.brandColor } : undefined}
                  >
                    <span className="block text-[10px] font-semibold uppercase tracking-wider opacity-70">{day.weekday}</span>
                    <span className="mt-0.5 block text-base font-semibold tabular">{day.day}</span>
                    <span className="block text-[10px] opacity-70">{day.month}</span>
                  </button>
                );
              })}
            </div>

            {slotsLoading ? (
              <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {Array.from({ length: 12 }).map((_, index) => (
                  <Skeleton key={index} className="h-11 rounded-xl" />
                ))}
              </div>
            ) : slotsError ? (
              <p role="alert" className="mt-5 rounded-xl border border-red-600/20 bg-red-600/[0.06] px-4 py-3 text-sm text-red-700">{slotsError}</p>
            ) : slots.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed bg-background/40 p-6 text-center">
                <CalendarDays className="mx-auto h-6 w-6 text-muted-foreground" />
                <p className="mt-2 text-sm font-semibold">No open slots on this day</p>
                <p className="mt-1 text-xs text-muted-foreground">Try the next date on the strip, or ask the assistant.</p>
                <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => chooseDate(addDaysToKey(dateKey, 1))}>
                  Try next day
                </Button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {slotGroups.map((group) => (
                  <div key={group.label}>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{group.label}</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {group.slots.map((slot) => {
                        const active = selectedSlot?.startAt === slot.startAt && selectedSlot.staffId === slot.staffId;
                        return (
                          <button
                            key={`${slot.startAt}-${slot.staffId}`}
                            type="button"
                            data-testid="slot-option"
                            aria-pressed={active}
                            onClick={() => setSelectedSlot(slot)}
                            className={cn(
                              "rounded-xl border px-2 py-2.5 text-center transition-colors",
                              active ? "border-transparent text-white shadow-sm" : "bg-background/50 hover:border-foreground/30",
                            )}
                            style={active ? { backgroundColor: business.brandColor } : undefined}
                          >
                            <span className="block text-sm font-semibold tabular">
                              {formatInTimeZone(new Date(slot.startAt), business.timezone, "h:mm a")}
                            </span>
                            {!staffId && <span className="mt-0.5 block truncate text-[10px] opacity-70">{slot.staffName.split(" ")[0]}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex items-center justify-between gap-3 border-t pt-5">
              <p className="text-xs text-muted-foreground">
                {selectedSlot ? `Selected: ${selectedTime}` : "Pick a slot to continue."}
              </p>
              <Button type="button" disabled={!selectedSlot} onClick={() => setStep("details")}>
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {step === "details" && selectedService && selectedSlot && (
          <form onSubmit={submitDetails}>
            <button type="button" onClick={() => setStep("time")} className="mb-4 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-3.5 w-3.5" /> Change time
            </button>
            <h2 className="display text-2xl sm:text-[26px]">Almost there.</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">We'll send the confirmation and reminders on WhatsApp.</p>

            <div className="mt-5 rounded-2xl border bg-secondary/30 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{selectedService.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{selectedTime} · {selectedSlot.staffName}</p>
                </div>
                <p className="text-sm font-semibold tabular">{formatInr(selectedService.priceInr)}</p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="booking-name">Your name</Label>
                <Input
                  id="booking-name"
                  data-testid="booking-name"
                  autoComplete="name"
                  required
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Riya Sharma"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="booking-phone">Mobile number</Label>
                <Input
                  id="booking-phone"
                  data-testid="booking-phone"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  placeholder="98765 43210"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="booking-email">Email <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input
                  id="booking-email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  placeholder="riya@example.com"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="booking-notes">Anything we should know? <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Textarea
                  id="booking-notes"
                  value={form.notes}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                  placeholder="First visit, allergies, preferred style…"
                  maxLength={500}
                />
              </div>
            </div>

            {(formError || submitError) && (
              <p role="alert" className="mt-4 rounded-xl border border-red-600/20 bg-red-600/[0.06] px-3 py-2 text-xs font-medium text-red-700">
                {formError ?? submitError}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Lock className="h-3 w-3" /> Your details stay with {business.name}.
              </p>
              <Button type="submit" data-testid="booking-submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{selectedService.depositPercent > 0 ? "Continue to deposit" : "Confirm booking"} <ArrowRight className="h-4 w-4" /></>}
              </Button>
            </div>
          </form>
        )}

        {step === "payment" && booking && (
          <div>
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber/20 text-[#8a5a00]">
                <CreditCard className="h-5 w-5" />
              </span>
              <div>
                <h2 className="display text-2xl sm:text-[26px]">Pay the deposit.</h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  We're holding {selectedTime} for 15 minutes. Pay now to lock it in.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border bg-secondary/30 p-4">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <p className="text-sm font-semibold">{booking.service.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{booking.staff.name} · {selectedTime}</p>
                </div>
                <p className="text-sm font-semibold tabular">{formatInr(booking.amountInr)}</p>
              </div>
              <div className="flex items-center justify-between pt-3">
                <p className="text-sm font-medium">Deposit due today</p>
                <p className="text-xl font-semibold tabular">{formatInr(booking.depositInr)}</p>
              </div>
            </div>

            {checkout?.provider === "RAZORPAY" ? (
              <Button type="button" size="lg" className="mt-5 w-full" onClick={payWithRazorpay} disabled={paying}>
                {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Pay {formatInr(booking.depositInr)} with Razorpay <ArrowRight className="h-4 w-4" /></>}
              </Button>
            ) : (
              <div className="mt-5 rounded-2xl border-2 border-dashed border-foreground/15 bg-background/50 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink text-cream"><Sparkles className="h-3.5 w-3.5" /></span>
                    <div>
                      <p className="text-xs font-semibold">Mock UPI payment</p>
                      <p className="text-[10px] text-muted-foreground">No money moves in demo mode</p>
                    </div>
                  </div>
                  <span className="rounded-full border bg-card px-2 py-1 text-[10px] font-semibold text-muted-foreground">DEMO</span>
                </div>
                <p className="mt-3 rounded-lg bg-card px-3 py-2 text-center text-xs font-medium tabular">
                  {business.slug}@mockupi · {formatInr(booking.depositInr)}
                </p>
                <Button type="button" data-testid="pay-deposit" className="mt-3 w-full" onClick={() => pay()} disabled={paying}>
                  {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Pay {formatInr(booking.depositInr)} deposit <ArrowRight className="h-4 w-4" /></>}
                </Button>
                <Button type="button" variant="outline" className="mt-2 w-full" onClick={() => pay({ payFull: true })} disabled={paying}>
                  Pay full {formatInr(booking.amountInr)} instead
                </Button>
              </div>
            )}

            <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" />
              {business.refundPolicy} Cancellations are free up to {business.cancellationWindowHours} hours before.
            </p>
            {submitError && (
              <p role="alert" className="mt-3 rounded-xl border border-red-600/20 bg-red-600/[0.06] px-3 py-2 text-xs font-medium text-red-700">
                {submitError}
              </p>
            )}
            <p className="mt-4 text-center text-[10px] text-muted-foreground">
              Booking ref: {booking.token.slice(0, 8).toUpperCase()}
            </p>
          </div>
        )}

        {step === "done" && booking && (
          <div data-testid="booking-confirmed">
            <div className="text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-teal/10 text-teal">
                <CheckCircle2 className="h-7 w-7" />
              </span>
              <h2 className="display mt-3 text-3xl">You're booked.</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
                A confirmation has been queued on WhatsApp. {booking.paymentStatus !== "UNPAID" ? "Your payment is recorded." : "Pay at the counter."}
              </p>
            </div>

            <div className="mx-auto mt-6 max-w-sm rounded-2xl border bg-secondary/30 p-4">
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Service</dt>
                  <dd className="font-medium">{booking.service.name}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">With</dt>
                  <dd className="font-medium">{booking.staff.name}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">When</dt>
                  <dd className="text-right font-medium">
                    {formatInTimeZone(new Date(booking.startAt), business.timezone, "EEE, d MMM")}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {formatInTimeZone(new Date(booking.startAt), business.timezone, "h:mm a")}
                    </span>
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-t pt-2.5">
                  <dt className="text-muted-foreground">Total</dt>
                  <dd className="font-semibold tabular">{formatInr(booking.amountInr)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Paid</dt>
                  <dd className="font-medium tabular">
                    {booking.paymentStatus === "UNPAID" ? "At the counter" : booking.paymentStatus === "PAID" ? formatInr(booking.amountInr) : formatInr(booking.depositInr)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mx-auto mt-5 flex max-w-sm flex-col gap-2">
              <Button asChild variant="outline">
                <Link href={`/b/${business.slug}/confirm/${booking.token}`}>View receipt & booking details</Link>
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button asChild variant="ghost" size="sm">
                  <a href={`/api/public/bookings/${booking.token}/ics`}><Download className="h-3.5 w-3.5" /> Add to calendar</a>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <a
                    href={`https://wa.me/${business.phone.replace(/[^\d]/g, "").replace(/^0+/, "")}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp us
                  </a>
                </Button>
              </div>
            </div>

            <p className="mx-auto mt-5 max-w-sm text-center text-[11px] leading-relaxed text-muted-foreground">
              {business.refundPolicy}
            </p>

            <div className="mt-6 text-center">
              <Button type="button" variant="secondary" size="sm" onClick={reset}>Book another appointment</Button>
            </div>
          </div>
        )}
      </div>

      {(step === "service" || step === "staff" || step === "time" || step === "details") && (
        <div className="flex items-center justify-between gap-3 border-t bg-secondary/20 px-5 py-3 text-[11px] text-muted-foreground sm:px-7">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-teal" /> Live availability</span>
          <span className="inline-flex items-center gap-1.5"><UserRound className="h-3 w-3" /> {business.name}</span>
        </div>
      )}
    </div>
  );
}
