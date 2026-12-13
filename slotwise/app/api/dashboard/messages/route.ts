import type { NextRequest } from "next/server";
import { jsonError, requireOwner } from "@/lib/auth-guard";
import { listMessages } from "@/lib/repositories";
import { dispatchDueMessages, queueWinbackMessages } from "@/lib/jobs/messages";
import { z } from "zod";

export const dynamic = "force-dynamic";

const kindSchema = z.enum([
  "CONFIRMATION",
  "REMINDER_24H",
  "REMINDER_2H",
  "REMINDER_EXTRA",
  "REVIEW_REQUEST",
  "WINBACK",
  "AUTO_REPLY",
  "MANUAL",
]);

export async function GET(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const url = new URL(request.url);
    const kindParam = url.searchParams.get("kind");
    return Response.json({
      messages: await listMessages(session.user.tenantId, {
        kind: kindParam && kindParam !== "ALL" ? kindSchema.parse(kindParam) : undefined,
        take: 200,
      }),
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const tenantId = session.user.tenantId;
    const body = (await request.json().catch(() => ({}))) as { action?: string };
    if (body.action === "winback") {
      return Response.json(await queueWinbackMessages(tenantId));
    }
    return Response.json(await dispatchDueMessages({ tenantId }));
  } catch (error) {
    return jsonError(error);
  }
}
