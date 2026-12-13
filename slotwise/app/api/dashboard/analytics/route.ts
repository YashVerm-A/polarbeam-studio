import type { NextRequest } from "next/server";
import { jsonError, requireOwner } from "@/lib/auth-guard";
import { getTenantAnalytics } from "@/lib/analytics";
import { getTenantById } from "@/lib/repositories";
import { analyticsQuerySchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const parsed = analyticsQuerySchema.parse({
      days: new URL(request.url).searchParams.get("days") ?? "30",
    });
    const tenant = await getTenantById(session.user.tenantId);
    if (!tenant) return Response.json({ error: "Business not found." }, { status: 404 });
    return Response.json(await getTenantAnalytics(tenant.id, tenant.timezone, parsed.days));
  } catch (error) {
    return jsonError(error);
  }
}
