import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { parseInboundWhatsApp, verifyWhatsAppSignature } from "@/lib/whatsapp/client";
import { processInboundWhatsApp } from "@/lib/whatsapp/inbound";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token && token === (process.env.WHATSAPP_VERIFY_TOKEN ?? "slotwise-verify")) {
    return new Response(challenge ?? "ok", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(request: NextRequest) {
  const raw = await request.text();
  const signature = request.headers.get("x-hub-signature-256");

  if (!verifyWhatsAppSignature(raw, signature)) {
    return Response.json({ error: "Invalid signature." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const messages = parseInboundWhatsApp(payload);

  for (const message of messages) {
    const phoneNumberId = message.phoneNumberId ?? process.env.WHATSAPP_PHONE_NUMBER_ID ?? null;
    const tenant = phoneNumberId
      ? await prisma.tenant.findFirst({ where: { whatsappPhoneNumberId: phoneNumberId } })
      : null;

    if (!tenant) {
      console.warn("[whatsapp] no tenant mapped for phone number id", phoneNumberId);
      continue;
    }

    const eventId = message.messageId || `wa_${Date.now()}`;
    try {
      await prisma.webhookEvent.create({
        data: { provider: "whatsapp", eventId, tenantId: tenant.id },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        continue;
      }
      console.error("[whatsapp] dedupe failed", error);
      continue;
    }

    try {
      await processInboundWhatsApp({
        tenant,
        phone: message.from,
        text: message.text,
        messageId: message.messageId,
      });
    } catch (error) {
      console.error("[whatsapp] processing failed", error);
    }
  }

  return Response.json({ ok: true });
}
