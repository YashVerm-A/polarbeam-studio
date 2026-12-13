import type { NextRequest } from "next/server";
import { jsonError, requireOwner } from "@/lib/auth-guard";
import { getTenantById } from "@/lib/repositories";
import { updateSettings } from "@/lib/repositories/manage";
import { settingsSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    return Response.json({ tenant: await getTenantById(session.user.tenantId) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const input = settingsSchema.parse(await request.json());
    const tenant = await updateSettings(session.user.tenantId, input);
    return Response.json({ tenant });
  } catch (error) {
    return jsonError(error);
  }
}
