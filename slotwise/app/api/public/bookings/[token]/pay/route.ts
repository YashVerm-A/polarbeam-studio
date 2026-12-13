import type { NextRequest } from "next/server";
import { toPublicBooking } from "@/lib/api/dto";
import { ApiError, clientIp, jsonError } from "@/lib/auth-guard";
import { getBookingByToken } from "@/lib/repositories";
import { captureMockPayment, captureRazorpayPayment } from "@/lib/payments/service";
import { paymentsMode } from "@/lib/payments/razorpay";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { paymentCaptureSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: { token: string } },
) {
  try {
    const limit = rateLimit(`pay:${clientIp(request)}`, 20, 60_000);
    if (!limit.success) return rateLimitResponse(limit);

    const body = await request.json().catch(() => ({}));
    const parsed = paymentCaptureSchema.parse(body ?? {});

    if (paymentsMode() === "live") {
      if (parsed.provider !== "RAZORPAY" || !parsed.razorpayOrderId || !parsed.razorpayPaymentId || !parsed.razorpaySignature) {
        throw new ApiError(400, "Razorpay order and signature are required in live mode.");
      }
      await captureRazorpayPayment({
        token: params.token,
        orderId: parsed.razorpayOrderId,
        paymentId: parsed.razorpayPaymentId,
        signature: parsed.razorpaySignature,
      });
    } else {
      await captureMockPayment(params.token, { payFull: parsed.payFull });
    }

    const booking = await getBookingByToken(params.token);
    if (!booking) {
      return Response.json({ error: "Booking not found." }, { status: 404 });
    }

    return Response.json({ booking: toPublicBooking(booking), paid: true });
  } catch (error) {
    return jsonError(error);
  }
}
