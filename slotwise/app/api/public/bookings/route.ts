import type { NextRequest } from "next/server";
import { toPublicBooking } from "@/lib/api/dto";
import { clientIp, jsonError } from "@/lib/auth-guard";
import { createBooking } from "@/lib/booking/service";
import { ensurePaymentOrder } from "@/lib/payments/service";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { createBookingSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const limit = rateLimit(`book:${clientIp(request)}`, 12, 60_000);
    if (!limit.success) return rateLimitResponse(limit);

    const body = await request.json().catch(() => null);
    const parsed = createBookingSchema.parse(body);

    const booking = await createBooking(
      {
        slug: parsed.slug,
        serviceId: parsed.serviceId,
        staffId: parsed.staffId,
        startAt: new Date(parsed.startAt),
        name: parsed.name,
        phone: parsed.phone,
        email: parsed.email || undefined,
        notes: parsed.notes || undefined,
        source: "PUBLIC",
      },
      { now: new Date() },
    );

    const checkout = await ensurePaymentOrder(booking, booking.tenant);

    return Response.json(
      {
        booking: toPublicBooking(booking),
        requiresPayment: booking.requiresPayment,
        depositPercent: booking.depositPercent,
        checkout,
      },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
