import type { NextRequest } from "next/server";
import { handleAssistantTurn } from "@/lib/ai/assistant";
import { clientIp, jsonError } from "@/lib/auth-guard";
import { getTenantBySlug } from "@/lib/repositories";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { chatSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const limit = rateLimit(`chat:${clientIp(request)}`, 30, 60_000);
    if (!limit.success) return rateLimitResponse(limit);

    const body = await request.json().catch(() => null);
    const parsed = chatSchema.parse(body);

    const tenant = await getTenantBySlug(parsed.slug);
    if (!tenant) {
      return Response.json({ error: "Business not found." }, { status: 404 });
    }

    const result = await handleAssistantTurn({
      tenant,
      channel: "WEB",
      sessionId: parsed.sessionId,
      phone: parsed.phone,
      message: parsed.message,
    });

    return Response.json({
      sessionId: result.sessionId,
      reply: result.reply,
      quickReplies: result.quickReplies ?? [],
      handedOff: result.handedOff,
      language: result.language,
      bookingToken: result.bookingToken ?? null,
      paymentRequired: result.paymentRequired ?? false,
      depositInr: result.depositInr ?? 0,
      slug: tenant.slug,
    });
  } catch (error) {
    return jsonError(error);
  }
}
