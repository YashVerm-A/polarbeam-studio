import type { Tenant } from "@prisma/client";
import { getAvailability } from "@/lib/booking/availability";
import {
  cancelBooking,
  createBooking,
  rescheduleBooking,
  upcomingBookingsForCustomer,
} from "@/lib/booking/service";
import { prisma } from "@/lib/db";
import { listServices, findCustomerByPhone } from "@/lib/repositories";
import {
  addDaysToKey,
  dateLabel,
  dayKey,
  longDateLabel,
  timeLabel,
  todayKey,
} from "@/lib/time";
import { formatInr } from "@/lib/utils";
import type { ToolCallResult, ToolName } from "@/lib/ai/types";

export type TenantFacts = {
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  address: string | null;
  phone: string;
  email: string;
  timezone: string;
  cancellationWindowHours: number;
  refundPolicy: string;
  services: { id: string; name: string; priceInr: number; durationMin: number; description: string | null; depositPercent: number }[];
  staff: { id: string; name: string; title: string | null; serviceIds: string[] }[];
  faqs: { question: string; answer: string }[];
  hoursSummary: string;
};

function parseFaqs(value: Tenant["faqs"]): { question: string; answer: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      if (typeof record.question !== "string" || typeof record.answer !== "string") return null;
      return { question: record.question, answer: record.answer };
    })
    .filter((item): item is { question: string; answer: string } => Boolean(item));
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export async function getTenantFacts(tenant: Tenant): Promise<TenantFacts> {
  const [services, hours] = await Promise.all([
    listServices(tenant.id, true),
    prisma.workingHours.findMany({
      where: { tenantId: tenant.id },
      orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
    }),
  ]);

  const allStaff = await prisma.staff.findMany({
    where: { tenantId: tenant.id, active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { services: true },
  });

  const byDay = new Map<number, { start: number; end: number }>();
  for (const row of hours) {
    const current = byDay.get(row.dayOfWeek);
    if (!current) byDay.set(row.dayOfWeek, { start: row.startMinute, end: row.endMinute });
    else byDay.set(row.dayOfWeek, { start: Math.min(current.start, row.startMinute), end: Math.max(current.end, row.endMinute) });
  }
  const hourLabel = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const suffix = h >= 12 ? "pm" : "am";
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}${m ? `:${String(m).padStart(2, "0")}` : ""}${suffix}`;
  };
  const openDays = [...byDay.entries()]
    .sort(([a], [b]) => a - b)
    .map(([day, window]) => `${DAY_NAMES[day]} ${hourLabel(window.start)}–${hourLabel(window.end)}`);
  const closedDays = DAY_NAMES.filter((_, index) => !byDay.has(index));

  return {
    name: tenant.name,
    slug: tenant.slug,
    tagline: tenant.tagline,
    description: tenant.description,
    address: tenant.address,
    phone: tenant.phone,
    email: tenant.email,
    timezone: tenant.timezone,
    cancellationWindowHours: tenant.cancellationWindowHours,
    refundPolicy: tenant.refundPolicy,
    services: services.map((service) => ({
      id: service.id,
      name: service.name,
      priceInr: service.priceInr,
      durationMin: service.durationMin,
      description: service.description,
      depositPercent: service.depositPercent ?? tenant.depositPercent,
    })),
    staff: allStaff.map((member) => ({
      id: member.id,
      name: member.name,
      title: member.title,
      serviceIds: member.services.map((assignment) => assignment.serviceId),
    })),
    faqs: parseFaqs(tenant.faqs),
    hoursSummary: `${openDays.join("; ")}${closedDays.length ? `. Closed ${closedDays.join(", ")}` : ""}`,
  };
}

export async function checkAvailabilityTool(input: {
  tenant: Tenant;
  serviceId: string;
  dateKey: string;
  staffId?: string;
  now?: Date;
}) {
  const result = await getAvailability(
    {
      slug: input.tenant.slug,
      serviceId: input.serviceId,
      dateKey: input.dateKey,
      staffId: input.staffId,
    },
    { now: input.now },
  );
  return result.slots.map((slot) => ({
    startAt: slot.startAt,
    staffId: slot.staffId,
    label: `${timeLabel(new Date(slot.startAt), input.tenant.timezone)} · ${slot.staffName}`,
  }));
}

/** Look ahead for the next dates with open slots, used to recover gracefully. */
export async function nextAvailableDatesTool(input: {
  tenant: Tenant;
  serviceId: string;
  fromKey?: string;
  days?: number;
  staffId?: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const start = input.fromKey ?? todayKey(input.tenant.timezone);
  const found: { dateKey: string; label: string; slotCount: number }[] = [];
  for (let offset = 0; offset < (input.days ?? 5); offset += 1) {
    const key = addDaysToKey(start, offset);
    const slots = await checkAvailabilityTool({
      tenant: input.tenant,
      serviceId: input.serviceId,
      dateKey: key,
      staffId: input.staffId,
      now,
    });
    if (slots.length > 0) {
      found.push({
        dateKey: key,
        label: dateLabel(new Date(`${key}T12:00:00.000Z`), "UTC"),
        slotCount: slots.length,
      });
    }
  }
  return found;
}

export async function createBookingTool(input: {
  tenant: Tenant;
  serviceId: string;
  staffId: string;
  startAt: string;
  name: string;
  phone: string;
  email?: string;
  source?: "AI" | "WHATSAPP" | "PUBLIC";
}) {
  return createBooking({
    slug: input.tenant.slug,
    serviceId: input.serviceId,
    staffId: input.staffId,
    startAt: new Date(input.startAt),
    name: input.name,
    phone: input.phone,
    email: input.email,
    source: input.source ?? "AI",
  });
}

export async function upcomingBookingsTool(tenant: Tenant, phone: string) {
  const customer = await findCustomerByPhone(tenant.id, phone);
  if (!customer) return { customer: null, bookings: [] };
  const bookings = await upcomingBookingsForCustomer(tenant.id, customer.id);
  return {
    customer,
    bookings: bookings.map((booking) => ({
      id: booking.id,
      token: booking.publicToken,
      startAt: booking.startAt.toISOString(),
      label: `${dateLabel(booking.startAt, tenant.timezone)} at ${timeLabel(booking.startAt, tenant.timezone)}`,
      service: booking.service.name,
      serviceId: booking.serviceId,
      staffId: booking.staffId,
      staff: booking.staff.name,
      status: booking.status,
      amountInr: booking.amountInr,
      depositInr: booking.depositInr,
    })),
  };
}

export async function cancelBookingTool(tenant: Tenant, bookingId: string, reason?: string) {
  return cancelBooking({ tenantId: tenant.id, bookingId, reason });
}

export async function rescheduleBookingTool(input: {
  tenant: Tenant;
  bookingId: string;
  newStartAt: string;
  staffId?: string;
}) {
  return rescheduleBooking({
    tenantId: input.tenant.id,
    bookingId: input.bookingId,
    newStartAt: new Date(input.newStartAt),
    staffId: input.staffId,
  });
}

export async function businessFactsTool(tenant: Tenant) {
  return getTenantFacts(tenant);
}

function slotLabel(tenant: Tenant, startAt: string) {
  return `${dateLabel(new Date(startAt), tenant.timezone)} at ${timeLabel(new Date(startAt), tenant.timezone)}`;
}

export const TOOL_DEFINITIONS = [
  {
    name: "list_services",
    description: "List active services with exact names, durations, and prices. Use this before quoting any price.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    name: "business_facts",
    description: "Get the business address, phone, opening hours, FAQs, cancellation window, refund policy, staff, and services.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    name: "check_availability",
    description: "List real open slots for one service on one date. Never invent slots; always call this.",
    parameters: {
      type: "object",
      properties: {
        serviceId: { type: "string" },
        dateKey: { type: "string", description: "YYYY-MM-DD in the business timezone" },
        staffId: { type: "string" },
      },
      required: ["serviceId", "dateKey"],
    },
  },
  {
    name: "next_available_dates",
    description: "Find the next dates with availability when the requested date is full.",
    parameters: {
      type: "object",
      properties: { serviceId: { type: "string" }, fromDate: { type: "string" }, days: { type: "number" } },
      required: ["serviceId"],
    },
  },
  {
    name: "create_booking",
    description:
      "Create a real booking after the customer has confirmed service, slot, name, and phone. Returns a payment link if a deposit is due.",
    parameters: {
      type: "object",
      properties: {
        serviceId: { type: "string" },
        staffId: { type: "string" },
        startAt: { type: "string", description: "ISO datetime with offset" },
        name: { type: "string" },
        phone: { type: "string" },
      },
      required: ["serviceId", "staffId", "startAt", "name", "phone"],
    },
  },
  {
    name: "list_upcoming_bookings",
    description: "Find upcoming bookings for a customer phone number, used for cancel or reschedule requests.",
    parameters: {
      type: "object",
      properties: { phone: { type: "string" } },
      required: ["phone"],
    },
  },
  {
    name: "cancel_booking",
    description: "Cancel one of the customer's bookings, applying the business cancellation and refund policy.",
    parameters: {
      type: "object",
      properties: { bookingId: { type: "string" }, reason: { type: "string" } },
      required: ["bookingId"],
    },
  },
  {
    name: "reschedule_booking",
    description: "Move an existing booking to a real available slot returned by check_availability.",
    parameters: {
      type: "object",
      properties: { bookingId: { type: "string" }, startAt: { type: "string" }, staffId: { type: "string" } },
      required: ["bookingId", "startAt"],
    },
  },
] as const;

export async function executeTool(input: {
  name: ToolName;
  tenant: Tenant;
  args: Record<string, unknown>;
  now?: Date;
}): Promise<ToolCallResult> {
  const { name, tenant, args, now } = input;
  try {
    switch (name) {
      case "list_services": {
        const facts = await getTenantFacts(tenant);
        return {
          ok: true,
          data: facts.services,
          summary: facts.services
            .map((service) => `${service.name}: ${formatInr(service.priceInr)} (${service.durationMin} min)`)
            .join("\n"),
        };
      }
      case "business_facts": {
        const facts = await getTenantFacts(tenant);
        return {
          ok: true,
          data: facts,
          summary: `${facts.name} · ${facts.address ?? "address on request"} · ${facts.phone}\nHours: ${facts.hoursSummary}\nCancellation: ${facts.refundPolicy}`,
        };
      }
      case "check_availability": {
        const slots = await checkAvailabilityTool({
          tenant,
          serviceId: String(args.serviceId),
          dateKey: String(args.dateKey),
          staffId: args.staffId ? String(args.staffId) : undefined,
          now,
        });
        return {
          ok: true,
          data: slots,
          summary: slots.length
            ? slots.map((slot) => slot.label).join("\n")
            : "No open slots on that date.",
        };
      }
      case "next_available_dates": {
        const dates = await nextAvailableDatesTool({
          tenant,
          serviceId: String(args.serviceId),
          fromKey: args.fromDate ? String(args.fromDate) : undefined,
          days: typeof args.days === "number" ? args.days : 5,
          now,
        });
        return {
          ok: true,
          data: dates,
          summary: dates.length ? dates.map((date) => `${date.dateKey} (${date.slotCount} slots)`).join(", ") : "No availability in the next days.",
        };
      }
      case "create_booking": {
        const booking = await createBookingTool({
          tenant,
          serviceId: String(args.serviceId),
          staffId: String(args.staffId),
          startAt: String(args.startAt),
          name: String(args.name),
          phone: String(args.phone),
          source: "AI",
        });
        return {
          ok: true,
          data: {
            id: booking.id,
            token: booking.publicToken,
            startAt: booking.startAt.toISOString(),
            service: booking.service.name,
            staff: booking.staff.name,
            amountInr: booking.amountInr,
            depositInr: booking.depositInr,
            requiresPayment: booking.requiresPayment,
            riskLevel: booking.riskLevel,
          },
          summary: `${booking.service.name} with ${booking.staff.name} on ${slotLabel(tenant, booking.startAt.toISOString())}. ${
            booking.requiresPayment
              ? `Deposit ${formatInr(booking.depositInr)} due. Payment link: ${process.env.APP_URL ?? "http://localhost:3100"}/b/${tenant.slug}/confirm/${booking.publicToken}`
              : "Confirmed with no deposit due."
          }`,
        };
      }
      case "list_upcoming_bookings": {
        const result = await upcomingBookingsTool(tenant, String(args.phone));
        return {
          ok: true,
          data: result,
          summary: result.bookings.length
            ? result.bookings.map((booking) => `${booking.label} — ${booking.service} (${booking.id})`).join("\n")
            : "No upcoming bookings found.",
        };
      }
      case "cancel_booking": {
        const result = await cancelBookingTool(tenant, String(args.bookingId), args.reason ? String(args.reason) : undefined);
        return {
          ok: true,
          data: {
            id: result.booking.id,
            refundAmount: result.refundAmount,
            eligible: result.eligible,
          },
          summary: result.eligible
            ? result.refundAmount > 0
              ? `Cancelled. Refund of ${formatInr(result.refundAmount)} initiated.`
              : "Cancelled within policy. No refund was due."
            : `Cancelled outside the ${tenant.cancellationWindowHours}h policy window. No refund.`,
        };
      }
      case "reschedule_booking": {
        const booking = await rescheduleBookingTool({
          tenant,
          bookingId: String(args.bookingId),
          newStartAt: String(args.startAt),
          staffId: args.staffId ? String(args.staffId) : undefined,
        });
        return {
          ok: true,
          data: { id: booking.id, startAt: booking.startAt.toISOString() },
          summary: `Moved to ${slotLabel(tenant, booking.startAt.toISOString())}.`,
        };
      }
      default:
        return { ok: false, error: "Unknown tool", summary: "Unknown tool" };
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Tool failed",
      summary: error instanceof Error ? error.message : "Tool failed",
    };
  }
}

export function requestedDateLabel(tenant: Tenant, key: string) {
  return longDateLabel(new Date(`${key}T12:00:00.000Z`), "UTC");
}

export function tenantToday(tenant: Tenant) {
  return todayKey(tenant.timezone);
}

export function tenantDayKey(tenant: Tenant, date: Date) {
  return dayKey(date, tenant.timezone);
}
