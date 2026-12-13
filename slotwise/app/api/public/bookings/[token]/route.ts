import type { NextRequest } from "next/server";
import { toPublicBooking } from "@/lib/api/dto";
import { jsonError } from "@/lib/auth-guard";
import { ensurePaymentOrder } from "@/lib/payments/service";
import { getBookingByToken } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: { slug: string; token: string } },
) {
  try {
    const booking = await getBookingByToken(params.token);
    if (!booking || booking.tenant.slug !== params.slug) {
      return Response.json({ error: "Booking not found." }, { status: 404 });
    }

    let checkout = null;
    if (booking.status === "PENDING_PAYMENT" && booking.depositInr > 0) {
      checkout = await ensurePaymentOrder(booking, booking.tenant);
    }

    return Response.json({ booking: toPublicBooking(booking), checkout });
  } catch (error) {
    return jsonError(error);
  }
}
