import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { POST } from "@/app/api/leads/route";
import { prisma } from "@/lib/db";
import { createLead, listLeads, markLeadNotified } from "@/lib/leads";
import { sendLeadNotification } from "@/lib/notifications/email";
import { resetRateLimits } from "@/lib/rate-limit";
import { leadSchema } from "@/lib/validation/leads";

const suffix = randomUUID().slice(0, 8);
const notification = { BREVO_API_KEY: process.env.BREVO_API_KEY, LEAD_NOTIFY_EMAIL: process.env.LEAD_NOTIFY_EMAIL };

function payload(overrides: Record<string, unknown> = {}) {
  return {
    name: "Test Lead",
    businessName: `Test Business ${suffix}`,
    phone: "9876543210",
    email: `lead-${suffix}@example.test`,
    city: "Bengaluru",
    businessType: "salon",
    locations: 1,
    plan: "starter",
    message: "Please call after 5pm.",
    consent: true,
    ...overrides,
  };
}

function postLead(body: unknown, ip = `10.0.0.${Math.floor(Math.random() * 200) + 1}`) {
  return POST(
    new NextRequest("http://localhost:3100/api/leads", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    }),
  );
}

describe("lead capture", () => {
  beforeEach(() => {
    resetRateLimits();
    delete process.env.BREVO_API_KEY;
    delete process.env.LEAD_NOTIFY_EMAIL;
    delete process.env.SITE_MODE;
  });

  afterAll(async () => {
    await prisma.lead.deleteMany({ where: { email: { contains: suffix } } });
    if (notification.BREVO_API_KEY !== undefined) process.env.BREVO_API_KEY = notification.BREVO_API_KEY;
    if (notification.LEAD_NOTIFY_EMAIL !== undefined) {
      process.env.LEAD_NOTIFY_EMAIL = notification.LEAD_NOTIFY_EMAIL;
    }
  });

  it("stores a lead via the service and lists it newest first", async () => {
    const input = leadSchema.parse(payload({ plan: "multi", phone: "+91 98765 43210" }));
    const lead = await createLead(input);

    expect(lead.name).toBe("Test Lead");
    expect(lead.phone).toBe("+919876543210");
    expect(lead.plan).toBe("multi");
    expect(lead.status).toBe("NEW");
    expect(lead.notifiedAt).toBeNull();
    expect(lead.consentAt).toBeInstanceOf(Date);

    const listed = await listLeads(100);
    expect(listed.some((item) => item.id === lead.id)).toBe(true);
    expect(listed[0].createdAt.getTime()).toBeGreaterThanOrEqual(listed.at(-1)!.createdAt.getTime());

    const notified = await markLeadNotified(lead.id);
    expect(notified.notifiedAt).toBeInstanceOf(Date);
  });

  it("skips Brevo email without configuration and still keeps the lead", async () => {
    const lead = await createLead(leadSchema.parse(payload()));
    const result = await sendLeadNotification(lead);
    expect(result).toEqual({ sent: false });
    const stored = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(stored.notifiedAt).toBeNull();
  });

  it("POST /api/leads creates a lead, normalizes the phone and returns 201", async () => {
    const response = await postLead(payload({ name: "Route Lead", phone: "98765 43211", plan: "growth" }));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });

    const stored = await prisma.lead.findFirstOrThrow({
      where: { name: "Route Lead", email: `lead-${suffix}@example.test` },
    });
    expect(stored.phone).toBe("+919876543211");
    expect(stored.plan).toBe("growth");
    expect(stored.notifiedAt).toBeNull();
  });

  it("returns 400 with field errors for invalid input", async () => {
    const response = await postLead(payload({ name: "A", phone: "12345", consent: false }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: string; details: { path: string }[] };
    expect(body.error).toMatch(/highlighted fields/i);
    const paths = body.details.map((detail) => detail.path);
    expect(paths).toContain("name");
    expect(paths).toContain("phone");
    expect(paths).toContain("consent");
  });

  it("drops honeypot submissions with a 201 and stores nothing", async () => {
    const businessName = `Honeypot ${suffix}`;
    const response = await postLead(payload({ businessName, website: "https://spam.example" }));
    expect(response.status).toBe(201);
    expect(await prisma.lead.count({ where: { businessName } })).toBe(0);
  });

  it("rate limits after 5 requests per hour per IP", async () => {
    const ip = "203.0.113.77";
    for (let index = 0; index < 5; index += 1) {
      const response = await postLead(payload({ name: `Rate ${index}` }), ip);
      expect(response.status).toBe(201);
    }
    const limited = await postLead(payload({ name: "Rate 6" }), ip);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
  });

  it("returns 404 in client mode", async () => {
    process.env.SITE_MODE = "client";
    try {
      const response = await postLead(payload({ name: `Client Lead` }));
      expect(response.status).toBe(404);
      expect(await prisma.lead.count({ where: { name: "Client Lead" } })).toBe(0);
    } finally {
      delete process.env.SITE_MODE;
    }
  });
});
