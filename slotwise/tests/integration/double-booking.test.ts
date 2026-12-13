import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getAvailability } from "@/lib/booking/availability";
import { createBooking } from "@/lib/booking/service";
import { prisma } from "@/lib/db";
import { addDaysToKey, localDateTimeToUtc, todayKey } from "@/lib/time";
import { createFixture, destroyFixtures, type Fixture } from "../helpers/fixtures";

const IST = "Asia/Kolkata";

describe("double-booking prevention", () => {
  let fixture: Fixture;
  let startAt: Date;

  beforeAll(async () => {
    fixture = await createFixture({ name: "Race Salon" });
    const key = addDaysToKey(todayKey(IST), 4);
    const day = await getAvailability({
      slug: fixture.tenant.slug,
      serviceId: fixture.service.id,
      dateKey: key,
    });
    expect(day.slots.length).toBeGreaterThan(0);
    startAt = new Date(day.slots[Math.floor(day.slots.length / 2)].startAt);
  });

  afterAll(async () => {
    if (fixture) await destroyFixtures([fixture]);
  });

  it("allocates one of two simultaneous bookings and rejects the other", async () => {
    const results = await Promise.allSettled([
      createBooking({
        slug: fixture.tenant.slug,
        serviceId: fixture.service.id,
        staffId: fixture.staff.id,
        startAt,
        name: "Race One",
        phone: "9876510001",
      }),
      createBooking({
        slug: fixture.tenant.slug,
        serviceId: fixture.service.id,
        staffId: fixture.staff.id,
        startAt,
        name: "Race Two",
        phone: "9876510002",
      }),
    ]);

    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected") as PromiseRejectedResult[];

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toMatchObject({ status: 409 });

    const bookings = await prisma.booking.findMany({
      where: { tenantId: fixture.tenant.id, startAt, status: { not: "CANCELLED" } },
    });
    expect(bookings).toHaveLength(1);
  });

  it("rejects a second non-overlapping booking that reuses the first one's buffers", async () => {
    const bookings = await prisma.booking.findMany({
      where: { tenantId: fixture.tenant.id, startAt },
      include: { service: true },
    });
    const existing = bookings[0];
    expect(existing).toBeTruthy();

    // 45 minutes after the first start: exactly when its 45 minute service
    // ends, but still inside the 15 minute after-buffer.
    const tooClose = new Date(existing.startAt.getTime() + 45 * 60_000);

    await expect(
      createBooking({
        slug: fixture.tenant.slug,
        serviceId: fixture.service.id,
        staffId: fixture.staff.id,
        startAt: tooClose,
        name: "Buffer Clash",
        phone: "9876510003",
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("enforces the exclusion constraint even when the service layer is bypassed", async () => {
    const existing = await prisma.booking.findFirstOrThrow({
      where: { tenantId: fixture.tenant.id, startAt },
    });
    const customer = await prisma.customer.create({
      data: { tenantId: fixture.tenant.id, name: "Direct Insert", phone: "9876510004" },
    });

    await expect(
      prisma.booking.create({
        data: {
          publicToken: `direct-${Date.now()}`,
          tenantId: fixture.tenant.id,
          customerId: customer.id,
          serviceId: fixture.service.id,
          staffId: fixture.staff.id,
          startAt: new Date(existing.startAt.getTime() + 30 * 60_000),
          endAt: new Date(existing.endAt.getTime() + 30 * 60_000),
          blockStart: new Date(existing.blockStart.getTime() + 30 * 60_000),
          blockEnd: new Date(existing.blockEnd.getTime() + 30 * 60_000),
          status: "CONFIRMED",
          amountInr: 850,
          depositInr: 0,
          paymentStatus: "UNPAID",
        },
      }),
    ).rejects.toThrow(/booking_staff_no_overlap|exclusion constraint|23P01/);
  });
});
