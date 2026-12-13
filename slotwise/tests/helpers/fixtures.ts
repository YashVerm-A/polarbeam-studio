import { randomUUID } from "node:crypto";
import type { Service, Staff, Tenant } from "@prisma/client";
import { prisma } from "@/lib/db";

export type Fixture = {
  tenant: Tenant;
  service: Service;
  staff: Staff;
  suffix: string;
};

/**
 * Creates an isolated tenant for integration tests. Every fixture gets a
 * unique slug/email/phone so parallel or repeated runs never touch demo data.
 */
export async function createFixture(
  options: {
    name?: string;
    depositPercent?: number;
    durationMin?: number;
    priceInr?: number;
    bufferBeforeMin?: number;
    bufferAfterMin?: number;
  } = {},
): Promise<Fixture> {
  const suffix = randomUUID().slice(0, 8);
  const tenant = await prisma.tenant.create({
    data: {
      slug: `test-${suffix}`,
      name: options.name ?? `Test Business ${suffix}`,
      tagline: "Integration fixture",
      description: "Created by the automated test suite.",
      phone: `+9199${suffix.replace(/\D/g, "").padEnd(8, "0").slice(0, 8)}`,
      email: `owner-${suffix}@example.test`,
      address: "Test address, Mumbai",
      timezone: "Asia/Kolkata",
      slotIntervalMin: 15,
      depositPercent: options.depositPercent ?? 0,
      cancellationWindowHours: 24,
      refundPolicy: "Full refund up to 24 hours before the appointment.",
      faqs: [
        { question: "Do you have parking?", answer: "Yes, two spaces behind the building." },
        { question: "What is your cancellation policy?", answer: "Cancel 24 hours ahead for a full refund." },
      ],
    },
  });

  const service = await prisma.service.create({
    data: {
      tenantId: tenant.id,
      name: "Signature haircut",
      description: "Consultation, cut and finish.",
      durationMin: options.durationMin ?? 45,
      bufferBeforeMin: options.bufferBeforeMin ?? 10,
      bufferAfterMin: options.bufferAfterMin ?? 15,
      priceInr: options.priceInr ?? 850,
      active: true,
    },
  });

  const staff = await prisma.staff.create({
    data: {
      tenantId: tenant.id,
      name: "Aisha Khan",
      title: "Senior stylist",
      active: true,
      services: { create: { serviceId: service.id } },
      workingHours: {
        create: Array.from({ length: 7 }, (_, dayOfWeek) => ({
          tenantId: tenant.id,
          dayOfWeek,
          startMinute: 600,
          endMinute: 1140,
        })),
      },
    },
  });

  return { tenant, service, staff, suffix };
}

export async function destroyFixture(fixture: Fixture) {
  await prisma.tenant.deleteMany({ where: { id: fixture.tenant.id } });
}

export async function destroyFixtures(fixtures: Fixture[]) {
  await prisma.tenant.deleteMany({ where: { id: { in: fixtures.map((fixture) => fixture.tenant.id) } } });
}
