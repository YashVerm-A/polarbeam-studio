import type { NextRequest } from "next/server";
import { ZodError } from "zod";
import { clientIp } from "@/lib/auth-guard";
import { createLead } from "@/lib/leads";
import { sendLeadNotification } from "@/lib/notifications/email";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { isClientMode, salesEmail } from "@/lib/site";
import { leadSchema } from "@/lib/validation/leads";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (isClientMode()) {
    return Response.json({ error: "Not found." }, { status: 404 });
  }

  const limit = rateLimit(`leads:${clientIp(request)}`, 5, 60 * 60 * 1000);
  if (!limit.success) return rateLimitResponse(limit);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!raw || typeof raw !== "object") {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: bots that fill the hidden "website" field get a normal-looking
  // success and nothing is stored.
  const honeypot = (raw as { website?: unknown }).website;
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return Response.json({ ok: true }, { status: 201 });
  }

  try {
    const input = leadSchema.parse(raw);
    const lead = await createLead(input);
    await sendLeadNotification(lead);
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return Response.json(
        {
          error: "Please check the highlighted fields.",
          details: error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }
    console.error("[leads] failed to store setup request");
    return Response.json(
      { error: `Could not save your request. Please try again or email ${salesEmail()}.` },
      { status: 500 },
    );
  }
}
