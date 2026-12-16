import type { Tenant } from "@prisma/client";
import { executeTool, TOOL_DEFINITIONS, type TenantFacts } from "@/lib/ai/tools";
import type { ToolName } from "@/lib/ai/types";

export type AiProviderName = "mock" | "openai" | "anthropic";

export function aiProvider(): AiProviderName {
  const value = (process.env.AI_PROVIDER ?? "mock").toLowerCase();
  if (value === "openai" || value === "anthropic") return value;
  return "mock";
}

export function aiConfigured() {
  const provider = aiProvider();
  if (provider === "mock") return true;
  if (provider === "openai") return Boolean(process.env.OPENAI_API_KEY);
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export type RealAssistantInput = {
  tenant: Tenant;
  facts: TenantFacts;
  history: { role: "user" | "assistant"; content: string }[];
  message: string;
  phone?: string;
  now: Date;
};

export type RealAssistantResult = {
  reply: string;
  toolMessages: { name: string; args: Record<string, unknown>; result: string }[];
  bookingToken?: string;
  paymentRequired?: boolean;
  depositInr?: number;
};

function systemPrompt(input: RealAssistantInput) {
  const { tenant, facts } = input;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: tenant.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(input.now);

  const services = facts.services
    .map(
      (service) =>
        `- ${service.name} | id=${service.id} | ₹${service.priceInr} | ${service.durationMin} min | deposit ${service.depositPercent}% | ${service.description ?? ""}`,
    )
    .join("\n");
  const staff = facts.staff
    .map((member) => `- ${member.name}${member.title ? ` (${member.title})` : ""} | id=${member.id}`)
    .join("\n");
  const faqs = facts.faqs.map((faq) => `Q: ${faq.question}\nA: ${faq.answer}`).join("\n");

  return `You are the customer assistant for ${tenant.name}, an appointment business in India.

BUSINESS FACTS (the only source of truth):
Name: ${tenant.name}
Address: ${facts.address ?? "not listed"}
Phone: ${facts.phone}
Timezone: ${tenant.timezone}
Today: ${today}
Hours: ${facts.hoursSummary}
Cancellation: free until ${facts.cancellationWindowHours} hours before the appointment.
Refund policy: ${facts.refundPolicy}

SERVICES (exact prices):
${services || "No services listed."}

STAFF:
${staff || "No staff listed."}

FAQS:
${faqs || "No FAQs listed."}

RULES:
1. Never invent prices, slots, staff, addresses, or policies. Use the facts above and tools only.
2. Always call check_availability before offering any time. Only offer slots returned by the tool.
3. To create a booking you must have: service, real available slot, customer name, and Indian mobile number. Read the summary back and get an explicit yes before create_booking.
4. If the customer writes Hindi or Hinglish, reply in the same language. Keep replies short and warm, like a helpful front desk.
5. If a slot is taken, apologise briefly and offer the next real options. Do not guess.
6. After create_booking, if a deposit is due, include the exact payment link from the tool result and say the slot is held for 15 minutes.
7. If asked for a human, say the team will reply here shortly. Do not promise a callback time.
8. For cancel or reschedule, first use list_upcoming_bookings with the customer's phone number. Confirm before cancelling.
9. One question at a time. Do not dump every service unless asked.`;
}

type ToolTrace = { name: string; args: Record<string, unknown>; result: string; data?: unknown };

function toolResultText(result: { summary: string; error?: string }) {
  return result.error ? `Error: ${result.error}` : result.summary;
}

async function runTool(
  input: RealAssistantInput,
  name: string,
  args: Record<string, unknown>,
  trace: ToolTrace[],
) {
  const known = new Set(TOOL_DEFINITIONS.map((tool) => tool.name));
  if (!known.has(name as never)) {
    return `Unknown tool ${name}`;
  }
  const result = await executeTool({
    name: name as ToolName,
    tenant: input.tenant,
    args,
    now: input.now,
  });
  trace.push({ name, args, result: result.summary, data: result.data });
  return toolResultText(result);
}

function extractBooking(trace: ToolTrace[]) {
  const created = [...trace].reverse().find((item) => item.name === "create_booking");
  if (!created || !created.data || typeof created.data !== "object") return {};
  const data = created.data as {
    token?: string;
    requiresPayment?: boolean;
    depositInr?: number;
  };
  return {
    bookingToken: data.token,
    paymentRequired: data.requiresPayment,
    depositInr: data.depositInr,
  };
}

async function runOpenAi(input: RealAssistantInput): Promise<RealAssistantResult> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not configured.");
  const base = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";
  const messages: Record<string, unknown>[] = [
    { role: "system", content: systemPrompt(input) },
    ...input.history.map((item) => ({ role: item.role, content: item.content })),
    { role: "user", content: input.message },
  ];
  const trace: ToolTrace[] = [];

  for (let round = 0; round < 6; round += 1) {
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages,
        tools: TOOL_DEFINITIONS.map((tool) => ({
          type: "function",
          function: { name: tool.name, description: tool.description, parameters: tool.parameters },
        })),
        tool_choice: "auto",
      }),
      signal: AbortSignal.timeout(30_000),
    });

    const json = (await response.json().catch(() => ({}))) as {
      choices?: {
        message?: {
          content?: string | null;
          tool_calls?: { id: string; function: { name: string; arguments: string } }[];
        };
      }[];
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new Error(json.error?.message ?? `AI provider error ${response.status}`);
    }

    const message = json.choices?.[0]?.message;
    if (!message) throw new Error("The AI provider returned an empty response.");

    if (message.tool_calls?.length) {
      messages.push({
        role: "assistant",
        content: message.content ?? "",
        tool_calls: message.tool_calls,
      });
      for (const call of message.tool_calls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}") as Record<string, unknown>;
        } catch {
          args = {};
        }
        const result = await runTool(input, call.function.name, args, trace);
        messages.push({ role: "tool", tool_call_id: call.id, content: result });
      }
      continue;
    }

    return {
      reply: (message.content ?? "").trim() || "Sorry, could you say that again?",
      toolMessages: trace.map((item) => ({ name: item.name, args: item.args, result: item.result })),
      ...extractBooking(trace),
    };
  }

  return {
    reply: "Let me connect you with the team so they can finish this.",
    toolMessages: trace.map((item) => ({ name: item.name, args: item.args, result: item.result })),
    ...extractBooking(trace),
  };
}

async function runAnthropic(input: RealAssistantInput): Promise<RealAssistantResult> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not configured.");
  const model = process.env.ANTHROPIC_MODEL?.trim() || process.env.AI_MODEL?.trim() || "claude-sonnet-4-5";
  const messages: Record<string, unknown>[] = [
    ...input.history.map((item) => ({ role: item.role, content: item.content })),
    { role: "user", content: input.message },
  ];
  const trace: ToolTrace[] = [];

  for (let round = 0; round < 6; round += 1) {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        system: systemPrompt(input),
        messages,
        tools: TOOL_DEFINITIONS.map((tool) => ({
          name: tool.name,
          description: tool.description,
          input_schema: tool.parameters,
        })),
      }),
      signal: AbortSignal.timeout(30_000),
    });

    const json = (await response.json().catch(() => ({}))) as {
      content?: (
        | { type: "text"; text: string }
        | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
      )[];
      stop_reason?: string;
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new Error(json.error?.message ?? `AI provider error ${response.status}`);
    }

    const blocks = json.content ?? [];
    const toolUses = blocks.filter((block): block is { type: "tool_use"; id: string; name: string; input: Record<string, unknown> } => block.type === "tool_use");

    if (toolUses.length > 0) {
      messages.push({ role: "assistant", content: blocks });
      const results: Record<string, unknown>[] = [];
      for (const tool of toolUses) {
        const result = await runTool(input, tool.name, tool.input ?? {}, trace);
        results.push({ type: "tool_result", tool_use_id: tool.id, content: result });
      }
      messages.push({ role: "user", content: results });
      continue;
    }

    const text = blocks
      .filter((block): block is { type: "text"; text: string } => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    return {
      reply: text || "Sorry, could you say that again?",
      toolMessages: trace.map((item) => ({ name: item.name, args: item.args, result: item.result })),
      ...extractBooking(trace),
    };
  }

  return {
    reply: "Let me connect you with the team so they can finish this.",
    toolMessages: trace.map((item) => ({ name: item.name, args: item.args, result: item.result })),
    ...extractBooking(trace),
  };
}

export async function runRealAssistant(input: RealAssistantInput): Promise<RealAssistantResult> {
  if (aiProvider() === "anthropic") return runAnthropic(input);
  return runOpenAi(input);
}
