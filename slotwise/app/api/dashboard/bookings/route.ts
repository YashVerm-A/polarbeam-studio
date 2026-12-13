import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, requireOwner } from "@/lib/auth-guard";
import { listBookings } from "@/lib/repositories";
import { endOfDayUtc, startOfDayUtc } from "@/lib/time";
import { dateKeySchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

const statusSchema = z.enum(["PENDING_PAYMENT", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]);

export async function GET(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const tenantId = session.user.tenantId;
    const url = new URL(request.url);
    const dateParam = url.searchParams.get("date");
    const fromParam = url.searchParams.get("from");
    const toParam = url.searchParams.get("to");
    const timezone = url.searchParams.get("timezone") ?? "Asia/Kolkata";
    const statuses = (url.searchParams.get("status") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
      .map((value) => statusSchema.parse(value));

    let from: Date | undefined;
    let to: Date | undefined;
    if (dateParam) {
      const key = dateKeySchema.parse(dateParam);
      from = startOfDayUtc(key, timezone);
      to = endOfDayUtc(key, timezone);
    } else {
      if (fromParam) from = startOfDayUtc(dateKeySchema.parse(fromParam), timezone);
      if (toParam) to = startOfDayUtc(dateKeySchema.parse(toParam), timezone);
    }

    const bookings = await listBookings(tenantId, {
      from,
      to,
      status: statuses.length > 0 ? statuses : undefined,
      staffId: url.searchParams.get("staffId") || undefined,
      serviceId: url.searchParams.get("serviceId") || undefined,
      query: url.searchParams.get("q") || undefined,
      take: 300,
    });

    return Response.json({ bookings });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST() {
  return Response.json(
    { error: "Manual booking creation from the dashboard is not enabled in this build. Use the public page or the WhatsApp simulator." },
    { status: 405 },
  );
}
