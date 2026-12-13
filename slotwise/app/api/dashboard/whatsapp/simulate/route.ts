import type { NextRequest } from "next/server";
import { jsonError, requireOwner } from "@/lib/auth-guard";
import { getTenantById } from "@/lib/repositories";
import { processInboundWhatsApp } from "@/lib/whatsapp/inbound";
import { whatsappSimulateSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const tenant = await getTenantById(session.user.tenantId);
    if (!tenant) return Response.json({ error: "Business not found." }, { status: 404 });

    const input = whatsappSimulateSchema.parse(await request.json());
    const result = await processInboundWhatsApp({
      tenant,
      phone: input.phone,
      text: input.message,
      messageId: `sim_${Date.now()}`,
    });
    return Response.json(result);
  } catch (error) {
    return jsonError(error);
  }
}
