import { Prisma, type AiChannel } from "@prisma/client";
import { prisma } from "@/lib/db";
import { findCustomerByPhone } from "@/lib/repositories";
import { runMockAssistant } from "@/lib/ai/mock";
import { aiProvider, aiConfigured, runRealAssistant } from "@/lib/ai/providers";
import { getTenantFacts } from "@/lib/ai/tools";
import type {
  AssistantLanguage,
  AssistantSessionState,
  AssistantTurnInput,
  AssistantTurnResult,
} from "@/lib/ai/types";

const HANDOFF_RE = /\b(human|agent|real person|insaan|talk to someone|baat karni)\b/;

function handoffText(tenantName: string, phone: string, slug: string) {
  const appUrl = process.env.APP_URL ?? "http://localhost:3100";
  return `I'm connecting you with the ${tenantName} team (${phone}). Someone will reply here shortly. You can also book instantly at ${appUrl}/b/${slug}.`;
}

function providerFailureText(slug: string) {
  const appUrl = process.env.APP_URL ?? "http://localhost:3100";
  return `The assistant is temporarily unavailable, so I won't guess. You can book instantly at ${appUrl}/b/${slug}, or call the business directly.`;
}

export async function handleAssistantTurn(input: AssistantTurnInput): Promise<AssistantTurnResult> {
  const tenant = input.tenant;
  const channel: AiChannel = input.channel;

  let session =
    input.sessionId
      ? await prisma.aiSession.findFirst({
          where: { id: input.sessionId, tenantId: tenant.id, channel },
        })
      : null;

  if (!session && channel === "WHATSAPP" && input.phone) {
    session = await prisma.aiSession.findFirst({
      where: { tenantId: tenant.id, channel: "WHATSAPP", phone: input.phone },
      orderBy: { updatedAt: "desc" },
    });
  }

  if (!session) {
    session = await prisma.aiSession.create({
      data: {
        tenantId: tenant.id,
        channel,
        phone: input.phone ?? null,
        state: {},
      },
    });
  }

  const customer = input.phone ? await findCustomerByPhone(tenant.id, input.phone) : null;

  const historyRows = await prisma.aiMessage.findMany({
    where: { sessionId: session.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const history = historyRows
    .reverse()
    .filter((row) => row.role === "user" || row.role === "assistant")
    .map((row) => ({ role: row.role as "user" | "assistant", content: row.content }));

  await prisma.aiMessage.create({
    data: {
      sessionId: session.id,
      tenantId: tenant.id,
      role: "user",
      content: input.message,
    },
  });

  const now = new Date();
  const state = (session.state as AssistantSessionState | null) ?? {};
  let result: AssistantTurnResult;
  let toolMessages: { name: string; args: Record<string, unknown>; result: string }[] = [];

  const provider = aiProvider();
  const wantsHuman = HANDOFF_RE.test(input.message);

  if (provider === "mock") {
    const mock = await runMockAssistant({
      tenant,
      channel,
      message: input.message,
      state,
      handedOff: session.handedOff,
      phone: input.phone,
      customerName: customer?.name,
      now,
    });
    result = {
      sessionId: session.id,
      reply: mock.reply,
      state: mock.state,
      handedOff: mock.handedOff,
      language: mock.language,
      quickReplies: mock.quickReplies,
      bookingToken: mock.bookingToken,
      paymentRequired: mock.paymentRequired,
      depositInr: mock.depositInr,
    };
  } else if (!aiConfigured()) {
    const language: AssistantLanguage = "en";
    result = {
      sessionId: session.id,
      reply: providerFailureText(tenant.slug),
      state: { ...state, stage: "idle" },
      handedOff: false,
      language,
    };
  } else if (wantsHuman) {
    result = {
      sessionId: session.id,
      reply: handoffText(tenant.name, tenant.phone, tenant.slug),
      state: { ...state, stage: "idle", language: state.language ?? "en" },
      handedOff: true,
      language: state.language ?? "en",
    };
  } else {
    try {
      const facts = await getTenantFacts(tenant);
      const real = await runRealAssistant({
        tenant,
        facts,
        history,
        message: input.message,
        phone: input.phone,
        now,
      });
      toolMessages = real.toolMessages;
      result = {
        sessionId: session.id,
        reply: real.reply,
        state: { ...state, language: state.language ?? "en" },
        handedOff: false,
        language: state.language ?? "en",
        bookingToken: real.bookingToken,
        paymentRequired: real.paymentRequired,
        depositInr: real.depositInr,
      };
    } catch (error) {
      console.error("[ai] provider failed", error);
      result = {
        sessionId: session.id,
        reply: providerFailureText(tenant.slug),
        state: { ...state, stage: "idle" },
        handedOff: false,
        language: state.language ?? "en",
      };
    }
  }

  const writes: Prisma.PrismaPromise<unknown>[] = [
    prisma.aiSession.update({
      where: { id: session.id },
      data: {
        state: result.state as Prisma.InputJsonValue,
        handedOff: result.handedOff,
        phone: input.phone ?? session.phone,
      },
    }),
    prisma.aiMessage.create({
      data: {
        sessionId: session.id,
        tenantId: tenant.id,
        role: "assistant",
        content: result.reply,
      },
    }),
  ];

  for (const tool of toolMessages) {
    writes.push(
      prisma.aiMessage.create({
        data: {
          sessionId: session.id,
          tenantId: tenant.id,
          role: "tool",
          content: tool.result,
          toolName: tool.name,
          toolPayload: tool.args as Prisma.InputJsonValue,
        },
      }),
    );
  }

  await prisma.$transaction(writes);

  return result;
}

export async function getAiTranscript(tenantId: string, sessionId: string) {
  const session = await prisma.aiSession.findFirst({
    where: { id: sessionId, tenantId },
    include: {
      messages: { orderBy: { createdAt: "asc" }, take: 200 },
    },
  });
  return session;
}

export async function listWhatsAppSessions(tenantId: string) {
  return prisma.aiSession.findMany({
    where: { tenantId, channel: "WHATSAPP" },
    orderBy: { updatedAt: "desc" },
    take: 40,
    include: {
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
}

export async function latestWebSessionForPhone(tenantId: string, phone: string) {
  return prisma.aiSession.findFirst({
    where: { tenantId, phone, channel: "WEB" },
    orderBy: { updatedAt: "desc" },
  });
}
