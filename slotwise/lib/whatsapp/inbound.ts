import type { Tenant } from "@prisma/client";
import { prisma } from "@/lib/db";
import { handleAssistantTurn } from "@/lib/ai/assistant";
import { findCustomerByPhone } from "@/lib/repositories";
import { sendWhatsAppMessage, isOptOut, OPT_IN_KEYWORDS } from "@/lib/whatsapp/client";

export type InboundResult = {
  reply: string;
  sessionId: string | null;
  handedOff: boolean;
  status: "SENT" | "MOCKED" | "FAILED";
  optOut?: boolean;
  bookingToken?: string | null;
  paymentRequired?: boolean;
  depositInr?: number;
};

function normalizeIndianPhone(input: string) {
  const digits = input.replace(/[^\d]/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return input.startsWith("+") ? input : `+${digits}`;
}

async function logOutbound(input: {
  tenant: Tenant;
  phone: string;
  body: string;
  customerId?: string | null;
  bookingId?: string | null;
  status: "SENT" | "MOCKED" | "FAILED";
  error?: string;
  providerMessageId?: string;
}) {
  await prisma.message.create({
    data: {
      tenantId: input.tenant.id,
      customerId: input.customerId ?? null,
      bookingId: input.bookingId ?? null,
      kind: "AUTO_REPLY",
      channel: "WHATSAPP",
      direction: "OUTBOUND",
      status: input.status,
      body: input.body,
      sentAt: input.status === "FAILED" ? null : new Date(),
      error: input.error ?? null,
      meta: {
        phone: input.phone,
        source: "assistant",
        ...(input.providerMessageId ? { providerMessageId: input.providerMessageId } : {}),
      },
    },
  });
}

export async function processInboundWhatsApp(input: {
  tenant: Tenant;
  phone: string;
  text: string;
  messageId?: string;
}): Promise<InboundResult> {
  const tenant = input.tenant;
  const phone = normalizeIndianPhone(input.phone);
  const text = input.text.trim();
  const customer = await findCustomerByPhone(tenant.id, phone);

  await prisma.message.create({
    data: {
      tenantId: tenant.id,
      customerId: customer?.id ?? null,
      kind: "MANUAL",
      channel: "WHATSAPP",
      direction: "INBOUND",
      status: "SENT",
      body: text,
      sentAt: new Date(),
      meta: { phone, messageId: input.messageId ?? null, source: "whatsapp" },
    },
  });

  const replyAndSend = async (reply: string, handedOff: boolean, sessionId: string | null): Promise<InboundResult> => {
    const result = await sendWhatsAppMessage({
      tenant,
      to: phone,
      body: reply,
      templateName: "auto_reply",
    });
    const status: "SENT" | "MOCKED" | "FAILED" = result.error ? "FAILED" : result.mocked ? "MOCKED" : "SENT";
    await logOutbound({
      tenant,
      phone,
      body: reply,
      customerId: customer?.id ?? null,
      status,
      error: result.error,
      providerMessageId: result.messageId,
    });
    return { reply, sessionId, handedOff, status };
  };

  if (isOptOut(text)) {
    if (customer) {
      await prisma.customer.update({ where: { id: customer.id }, data: { optOut: true } });
      await prisma.message.updateMany({
        where: {
          tenantId: tenant.id,
          customerId: customer.id,
          status: "QUEUED",
          kind: { not: "CONFIRMATION" },
        },
        data: { status: "CANCELLED", error: "Customer opted out." },
      });
    }
    return replyAndSend(
      "You're unsubscribed from SlotWise messages. Reply START anytime to turn reminders back on. Existing appointments are unchanged.",
      false,
      null,
    );
  }

  if (customer?.optOut) {
    if (OPT_IN_KEYWORDS.includes(text.trim().toLowerCase())) {
      await prisma.customer.update({ where: { id: customer.id }, data: { optOut: false } });
      return replyAndSend("You're subscribed again. Reminders and updates are back on.", false, null);
    }
    return replyAndSend("You're currently unsubscribed. Reply START to turn messages back on.", false, null);
  }

  const turn = await handleAssistantTurn({
    tenant,
    channel: "WHATSAPP",
    phone,
    message: text,
    customerName: customer?.name,
  });

  return {
    ...(await replyAndSend(turn.reply, turn.handedOff, turn.sessionId)),
    bookingToken: turn.bookingToken ?? null,
    paymentRequired: turn.paymentRequired ?? false,
    depositInr: turn.depositInr ?? 0,
  };
}
