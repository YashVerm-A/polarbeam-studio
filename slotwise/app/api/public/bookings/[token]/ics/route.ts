import type { NextRequest } from "next/server";
import { getBookingByToken } from "@/lib/repositories";

export const dynamic = "force-dynamic";

function icsDate(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function escapeIcs(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { token: string } },
) {
  const booking = await getBookingByToken(params.token);
  if (!booking || booking.status === "CANCELLED") {
    return new Response("Booking not found", { status: 404 });
  }

  const title = `${booking.service.name} at ${booking.tenant.name}`;
  const description = [
    `With ${booking.staff.name}.`,
    `Amount: INR ${booking.amountInr}.`,
    booking.tenant.address ? `Address: ${booking.tenant.address}.` : "",
    `Cancellation: free until ${booking.tenant.cancellationWindowHours} hours before. ${booking.tenant.refundPolicy}`,
  ]
    .filter(Boolean)
    .join(" ");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SlotWise//Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${booking.publicToken}@slotwise`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(booking.startAt)}`,
    `DTEND:${icsDate(booking.endAt)}`,
    `SUMMARY:${escapeIcs(title)}`,
    `DESCRIPTION:${escapeIcs(description)}`,
    `LOCATION:${escapeIcs([booking.tenant.name, booking.tenant.address].filter(Boolean).join(", "))}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return new Response(`${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="slotwise-${booking.publicToken.slice(0, 8)}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
