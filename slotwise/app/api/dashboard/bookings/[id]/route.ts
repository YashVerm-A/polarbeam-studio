import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, requireOwner } from "@/lib/auth-guard";
import { rescheduleBooking, setBookingStatus } from "@/lib/booking/service";
import { getBooking } from "@/lib/repositories";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  status: z.enum(["CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED"]).optional(),
  startAt: z.string().datetime({ offset: true }).optional(),
  staffId: z.string().optional(),
  reason: z.string().trim().max(300).optional(),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const booking = await getBooking(session.user.tenantId, params.id);
    if (!booking) return Response.json({ error: "Booking not found." }, { status: 404 });
    return Response.json({ booking });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const tenantId = session.user.tenantId;
    const body = updateSchema.parse(await request.json().catch(() => ({})));

    if (!body.status && !body.startAt) {
      return Response.json({ error: "Provide a new status or a new start time." }, { status: 400 });
    }

    if (body.startAt) {
      const booking = await rescheduleBooking({
        tenantId,
        bookingId: params.id,
        newStartAt: new Date(body.startAt),
        staffId: body.staffId,
      });
      return Response.json({ booking });
    }

    const result = await setBookingStatus({
      tenantId,
      bookingId: params.id,
      status: body.status!,
      reason: body.reason,
    });
    return Response.json(result);
  } catch (error) {
    return jsonError(error);
  }
}
