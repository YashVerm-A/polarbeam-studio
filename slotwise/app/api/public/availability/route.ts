import type { NextRequest } from "next/server";
import { jsonError, clientIp } from "@/lib/auth-guard";
import { getAvailability } from "@/lib/booking/availability";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { availabilityQuerySchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const limit = rateLimit(`availability:${clientIp(request)}`, 120, 60_000);
    if (!limit.success) return rateLimitResponse(limit);

    const url = new URL(request.url);
    const parsed = availabilityQuerySchema.parse({
      slug: url.searchParams.get("slug") ?? "",
      serviceId: url.searchParams.get("serviceId") ?? "",
      date: url.searchParams.get("date") ?? "",
      staffId: url.searchParams.get("staffId") || undefined,
    });

    const result = await getAvailability({
      slug: parsed.slug,
      serviceId: parsed.serviceId,
      dateKey: parsed.date,
      staffId: parsed.staffId,
    });

    return Response.json({
      dateKey: result.dateKey,
      timezone: result.timezone,
      service: {
        id: result.service.id,
        name: result.service.name,
        durationMin: result.service.durationMin,
        priceInr: result.service.priceInr,
        depositPercent: result.service.depositPercent ?? result.tenant.depositPercent,
      },
      slots: result.slots,
    });
  } catch (error) {
    return jsonError(error);
  }
}
