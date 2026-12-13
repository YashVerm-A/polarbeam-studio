import { createHmac, timingSafeEqual } from "crypto";
import type { Tenant } from "@prisma/client";

export type WhatsAppSendResult = {
  mocked: boolean;
  messageId?: string;
  error?: string;
};

export function whatsappMode() {
  return process.env.WHATSAPP_MODE === "live" ? "live" : "mock";
}

export async function sendWhatsAppMessage(input: {
  tenant: Pick<Tenant, "whatsappPhoneNumberId" | "whatsappDisplayPhone">;
  to: string;
  body: string;
  templateName?: string;
}): Promise<WhatsAppSendResult> {
  if (whatsappMode() === "mock") {
    return { mocked: true, messageId: `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` };
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = input.tenant.whatsappPhoneNumberId ?? process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    return { mocked: false, error: "WhatsApp credentials are not configured." };
  }

  try {
    const response = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: input.to.replace(/^\+/, ""),
        type: "text",
        text: { preview_url: false, body: input.body },
      }),
    });

    const json = (await response.json().catch(() => ({}))) as {
      messages?: { id: string }[];
      error?: { message?: string };
    };

    if (!response.ok) {
      return { mocked: false, error: json.error?.message ?? `WhatsApp API error ${response.status}` };
    }
    return { mocked: false, messageId: json.messages?.[0]?.id };
  } catch (error) {
    return { mocked: false, error: error instanceof Error ? error.message : "WhatsApp request failed" };
  }
}

export function verifyWhatsAppSignature(rawBody: string, signature: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return whatsappMode() === "mock";
  if (!signature) return false;
  const expected = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export type InboundWhatsAppMessage = {
  from: string;
  text: string;
  messageId: string;
  phoneNumberId?: string;
  timestamp?: string;
};

export function parseInboundWhatsApp(payload: unknown): InboundWhatsAppMessage[] {
  const data = payload as {
    entry?: {
      changes?: {
        value?: {
          metadata?: { phone_number_id?: string };
          messages?: { from?: string; id?: string; timestamp?: string; text?: { body?: string }; type?: string }[];
        };
      }[];
    }[];
  };

  const out: InboundWhatsAppMessage[] = [];
  for (const entry of data.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      for (const message of value?.messages ?? []) {
        if (message.type && message.type !== "text") continue;
        if (!message.from || !message.text?.body) continue;
        out.push({
          from: `+${message.from.replace(/^\+/, "")}`,
          text: message.text.body,
          messageId: message.id ?? `wa_${Date.now()}`,
          phoneNumberId: value?.metadata?.phone_number_id,
          timestamp: message.timestamp,
        });
      }
    }
  }
  return out;
}

export const OPT_OUT_KEYWORDS = ["stop", "unsubscribe", "opt out", "optout", "band karo"];
export const OPT_IN_KEYWORDS = ["start", "unstop", "subscribe"];

export function isOptOut(text: string) {
  return OPT_OUT_KEYWORDS.some((keyword) => text.trim().toLowerCase() === keyword);
}
