import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { handleAssistantTurn } from "@/lib/ai/assistant";
import { runMockAssistant } from "@/lib/ai/mock";
import { prisma } from "@/lib/db";
import { addDaysToKey, timeLabel24, todayKey } from "@/lib/time";
import { createFixture, destroyFixtures, type Fixture } from "../helpers/fixtures";

const IST = "Asia/Kolkata";
const PHONE = "+919876530001";

describe("deterministic AI assistant", () => {
  let fixture: Fixture;

  beforeAll(async () => {
    fixture = await createFixture({ name: "Assistant Salon" });
  });

  afterAll(async () => {
    if (fixture) await destroyFixtures([fixture]);
  });

  it("answers in Hinglish with real services and slots", async () => {
    const turn = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "Hi, kal shaam haircut available hai?",
      state: {},
      handedOff: false,
    });

    expect(turn.language).toBe("hinglish");
    expect(turn.state.stage).toBe("choose_time");
    expect(turn.state.offered?.length).toBeGreaterThan(0);
    const offeredHours = turn.state.offered!.map((slot) =>
      Number(timeLabel24(new Date(slot.startAt), IST).slice(0, 2)),
    );
    expect(offeredHours.every((hour) => hour >= 17)).toBe(true);
    expect(turn.reply).toContain("Signature haircut");
    expect(turn.reply).not.toContain("₹0");
    expect(turn.reply).toMatch(/slot|time|samay/i);
  });

  it("never invents a price for an unknown service", async () => {
    const turn = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "How much is a laser hair removal?",
      state: {},
      handedOff: false,
    });

    expect(turn.reply).not.toMatch(/₹\d/);
  });

  it("answers FAQs from tenant data", async () => {
    const turn = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "Do you have parking?",
      state: {},
      handedOff: false,
    });

    expect(turn.reply).toContain("two spaces behind the building");
  });

  it("books, reschedules, then cancels using the same tools exposed to real providers", async () => {
    const first = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "Haircut kal",
      state: {},
      handedOff: false,
    });
    expect(first.state.offered?.length).toBeGreaterThan(0);

    const picked = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "first",
      state: first.state,
      handedOff: false,
    });
    expect(picked.state.stage).toBe("ask_name");

    const named = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "Priya Sharma",
      state: picked.state,
      handedOff: false,
    });
    expect(named.state.stage).toBe("ask_phone");

    const phoned = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: PHONE,
      state: named.state,
      handedOff: false,
    });
    expect(phoned.state.stage).toBe("confirm");

    const confirmed = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "haan",
      state: phoned.state,
      handedOff: false,
    });

    expect(confirmed.reply).toMatch(/confirm|booked/i);
    expect(confirmed.bookingToken).toBeTruthy();

    const booking = await prisma.booking.findFirstOrThrow({
      where: { tenantId: fixture.tenant.id, publicToken: confirmed.bookingToken! },
      include: { customer: true, service: true },
    });
    expect(booking.customer.phone).toBe(PHONE);
    expect(booking.service.id).toBe(fixture.service.id);
    expect(booking.source).toBe("AI");
    expect(booking.status).toBe("CONFIRMED");

    const askedToReschedule = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "reschedule booking",
      state: confirmed.state,
      handedOff: false,
    });
    expect(askedToReschedule.state.stage).toBe("reschedule_date");

    const dayAfter = addDaysToKey(todayKey(IST), 2);
    const rescheduleDate = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "day after tomorrow",
      state: askedToReschedule.state,
      handedOff: false,
    });
    expect(rescheduleDate.state.stage).toBe("reschedule_time");
    expect(rescheduleDate.state.offered?.length).toBeGreaterThan(0);
    expect(rescheduleDate.state.offered?.[0].startAt).toContain(dayAfter);

    const rescheduled = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "first",
      state: rescheduleDate.state,
      handedOff: false,
    });
    expect(rescheduled.reply).toMatch(/move|reschedul/i);

    const moved = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(moved.startAt.toISOString()).toBe(rescheduleDate.state.offered![0].startAt);

    const cancelPrompt = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "cancel booking",
      state: rescheduled.state,
      handedOff: false,
    });
    expect(cancelPrompt.state.stage).toBe("cancel_confirm");

    const cancelled = await runMockAssistant({
      tenant: fixture.tenant,
      channel: "WEB",
      message: "yes",
      state: cancelPrompt.state,
      handedOff: false,
    });
    expect(cancelled.reply).toMatch(/cancel/i);

    const after = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(after.status).toBe("CANCELLED");
  });
});

describe("assistant session orchestration", () => {
  let fixture: Fixture;

  beforeAll(async () => {
    fixture = await createFixture({ name: "Handoff Salon" });
  });

  afterAll(async () => {
    if (fixture) await destroyFixtures([fixture]);
  });

  it("persists the transcript and honours human handoff", async () => {
    const first = await handleAssistantTurn({
      tenant: fixture.tenant,
      channel: "WHATSAPP",
      phone: "+919876540001",
      message: "I want to talk to a human",
    });

    expect(first.handedOff).toBe(true);
    expect(first.reply).toContain(fixture.tenant.phone);

    const session = await prisma.aiSession.findFirstOrThrow({
      where: { id: first.sessionId, tenantId: fixture.tenant.id },
    });
    expect(session.handedOff).toBe(true);

    const messages = await prisma.aiMessage.findMany({
      where: { sessionId: first.sessionId },
      orderBy: { createdAt: "asc" },
    });
    expect(messages.map((message) => message.role)).toEqual(["user", "assistant"]);
    expect(messages[0].content).toBe("I want to talk to a human");

    const followUp = await handleAssistantTurn({
      tenant: fixture.tenant,
      sessionId: first.sessionId,
      channel: "WHATSAPP",
      phone: "+919876540001",
      message: "hello?",
    });
    expect(followUp.handedOff).toBe(true);
    expect(followUp.reply).toMatch(/team member/i);

    const reset = await handleAssistantTurn({
      tenant: fixture.tenant,
      sessionId: first.sessionId,
      channel: "WHATSAPP",
      phone: "+919876540001",
      message: "MENU",
    });
    expect(reset.handedOff).toBe(false);
    expect(reset.reply).toContain("assistant");
  });

  it("cannot resume another tenant's session by id", async () => {
    const other = await createFixture({ name: "Other Handoff" });
    try {
      const session = await prisma.aiSession.create({
        data: { tenantId: other.tenant.id, channel: "WEB", state: {} },
      });

      const result = await handleAssistantTurn({
        tenant: fixture.tenant,
        sessionId: session.id,
        channel: "WEB",
        message: "hello",
      });

      expect(result.sessionId).not.toBe(session.id);
      const otherSession = await prisma.aiSession.findUniqueOrThrow({ where: { id: session.id } });
      expect(otherSession.tenantId).toBe(other.tenant.id);
    } finally {
      await destroyFixtures([other]);
    }
  });
});
