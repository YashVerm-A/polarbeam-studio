import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { sendWhatsAppMessage } from "@/lib/whatsapp/client";
import { processInboundWhatsApp } from "@/lib/whatsapp/inbound";
import { createFixture, destroyFixtures, type Fixture } from "../helpers/fixtures";

describe("WhatsApp opt-out pipeline", () => {
  let fixture: Fixture;
  const phone = "+919876520001";

  beforeAll(async () => {
    fixture = await createFixture({ name: "Opt Out Salon" });
  });

  afterAll(async () => {
    if (fixture) await destroyFixtures([fixture]);
  });

  it("mocks outbound sends without network access", async () => {
    const result = await sendWhatsAppMessage({
      tenant: fixture.tenant,
      to: phone,
      body: "Test",
      templateName: "auto_reply",
    });
    expect(result.mocked).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it("marks a customer opted out and cancels queued reminders", async () => {
    const customer = await prisma.customer.create({
      data: { tenantId: fixture.tenant.id, name: "Opt Out Customer", phone },
    });
    const booking = await prisma.booking.create({
      data: {
        publicToken: randomUUID().replace(/-/g, ""),
        tenantId: fixture.tenant.id,
        customerId: customer.id,
        serviceId: fixture.service.id,
        staffId: fixture.staff.id,
        startAt: new Date("2027-01-10T10:00:00.000Z"),
        endAt: new Date("2027-01-10T10:45:00.000Z"),
        blockStart: new Date("2027-01-10T09:50:00.000Z"),
        blockEnd: new Date("2027-01-10T11:00:00.000Z"),
        status: "CONFIRMED",
        amountInr: 850,
        depositInr: 0,
        paymentStatus: "UNPAID",
      },
    });
    const queued = await prisma.message.create({
      data: {
        tenantId: fixture.tenant.id,
        customerId: customer.id,
        bookingId: booking.id,
        kind: "REMINDER_24H",
        direction: "OUTBOUND",
        status: "QUEUED",
        body: "Reminder",
        scheduledAt: new Date("2027-01-09T10:00:00.000Z"),
      },
    });

    const result = await processInboundWhatsApp({
      tenant: fixture.tenant,
      phone,
      text: " STOP ",
      messageId: "wa-test-stop",
    });

    expect(result.status).toBe("MOCKED");
    expect(result.optOut).toBeUndefined();
    expect(result.reply).toMatch(/unsubscribed/i);

    const updatedCustomer = await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } });
    expect(updatedCustomer.optOut).toBe(true);

    const updatedMessage = await prisma.message.findUniqueOrThrow({ where: { id: queued.id } });
    expect(updatedMessage.status).toBe("CANCELLED");

    const log = await prisma.message.findFirst({
      where: { tenantId: fixture.tenant.id, direction: "INBOUND", body: "STOP" },
    });
    expect(log).not.toBeNull();
  });

  it("keeps replying but stays quiet after opt-out, then honours START", async () => {
    const blocked = await processInboundWhatsApp({
      tenant: fixture.tenant,
      phone,
      text: "Do you have a slot tomorrow?",
    });
    expect(blocked.reply).toMatch(/unsubscribed/i);
    expect(blocked.sessionId).toBeNull();

    const resumed = await processInboundWhatsApp({
      tenant: fixture.tenant,
      phone,
      text: "START",
    });
    expect(resumed.reply).toMatch(/subscribed again/i);

    const customer = await prisma.customer.findFirstOrThrow({
      where: { tenantId: fixture.tenant.id, phone },
    });
    expect(customer.optOut).toBe(false);
  });

  it("scopes the opt-out to the tenant that received it", async () => {
    const other = await createFixture({ name: "Other Salon" });
    try {
      const otherCustomer = await prisma.customer.create({
        data: { tenantId: other.tenant.id, name: "Other Customer", phone },
      });

      await processInboundWhatsApp({ tenant: fixture.tenant, phone, text: "STOP" });

      const refreshed = await prisma.customer.findUniqueOrThrow({ where: { id: otherCustomer.id } });
      expect(refreshed.optOut).toBe(false);
    } finally {
      await destroyFixtures([other]);
    }
  });
});
