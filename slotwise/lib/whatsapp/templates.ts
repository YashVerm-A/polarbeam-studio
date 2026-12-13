import type { Booking, Customer, MessageKind, Service, Tenant } from "@prisma/client";
import { dateLabel, timeLabel } from "@/lib/time";
import { formatInr } from "@/lib/utils";

type BookingContext = {
  booking: Pick<Booking, "startAt" | "endAt" | "amountInr" | "depositInr" | "publicToken">;
  service: Pick<Service, "name">;
  customer: Pick<Customer, "name" | "phone">;
  tenant: Pick<Tenant, "name" | "address" | "phone" | "timezone" | "cancellationWindowHours">;
};

const templates: Record<MessageKind, (ctx: BookingContext) => string> = {
  CONFIRMATION: ({ tenant, customer, service, booking }) =>
    `Hi ${customer.name.split(" ")[0]}, your ${service.name} at ${tenant.name} is confirmed for ${dateLabel(
      booking.startAt,
      tenant.timezone,
    )} at ${timeLabel(booking.startAt, tenant.timezone)}. Amount ${formatInr(
      booking.amountInr,
    )}.${tenant.address ? ` Address: ${tenant.address}.` : ""} Reply STOP to opt out.`,
  REMINDER_24H: ({ tenant, customer, service, booking }) =>
    `Reminder: ${customer.name.split(" ")[0]}, you have ${service.name} at ${tenant.name} tomorrow, ${dateLabel(
      booking.startAt,
      tenant.timezone,
    )} at ${timeLabel(booking.startAt, tenant.timezone)}. Reply STOP to opt out.`,
  REMINDER_2H: ({ tenant, customer, service, booking }) =>
    `See you soon, ${customer.name.split(" ")[0]}! Your ${service.name} at ${tenant.name} is at ${timeLabel(
      booking.startAt,
      tenant.timezone,
    )} today. Reply STOP to opt out.`,
  REMINDER_EXTRA: ({ tenant, customer, service, booking }) =>
    `A quick extra reminder for your ${service.name} at ${tenant.name} on ${dateLabel(
      booking.startAt,
      tenant.timezone,
    )} at ${timeLabel(booking.startAt, tenant.timezone)}. If you can't make it, please cancel so someone else can take the slot.`,
  REVIEW_REQUEST: ({ tenant, customer, service, booking }) =>
    `Thanks for visiting ${tenant.name}, ${customer.name.split(" ")[0]}. How was your ${service.name}? Reply with a rating or a few words — we read every message.`,
  WINBACK: ({ tenant, customer, service }) =>
    `We miss you at ${tenant.name}, ${customer.name.split(" ")[0]}. It's been a while since your last ${service.name}. Reply BOOK and we'll find you a slot.`,
  AUTO_REPLY: ({ customer }) => `Thanks ${customer.name.split(" ")[0]}, we've received your message.`,
  MANUAL: () => "",
};

export function renderTemplate(kind: MessageKind, ctx: BookingContext): string {
  return templates[kind](ctx);
}

export function renderWinback(
  tenant: Pick<Tenant, "name" | "slug" | "timezone">,
  customer: Pick<Customer, "name">,
  serviceName: string,
) {
  const appUrl = process.env.APP_URL ?? "http://localhost:3100";
  return `We miss you at ${tenant.name}, ${customer.name.split(" ")[0]}. It's been a while since your last ${serviceName}. Book again this month: ${appUrl}/b/${tenant.slug}`;
}

export const templateNameFor = (kind: MessageKind) =>
  ({
    CONFIRMATION: "booking_confirmation",
    REMINDER_24H: "booking_reminder_24h",
    REMINDER_2H: "booking_reminder_2h",
    REMINDER_EXTRA: "booking_reminder_extra",
    REVIEW_REQUEST: "post_visit_review",
    WINBACK: "winback_offer",
    AUTO_REPLY: "auto_reply",
    MANUAL: "manual_message",
  })[kind];
