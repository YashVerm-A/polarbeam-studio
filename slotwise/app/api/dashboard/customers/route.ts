import type { NextRequest } from "next/server";
import { jsonError, requireOwner } from "@/lib/auth-guard";
import { listCustomers } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const url = new URL(request.url);
    const customers = await listCustomers(session.user.tenantId, url.searchParams.get("q") ?? undefined);
    return Response.json({ customers });
  } catch (error) {
    return jsonError(error);
  }
}
