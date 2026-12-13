import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBooking } from "@/lib/booking/service";
import { getAvailability } from "@/lib/booking/availability";
import { ApiError } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import {
  getBusinessWithCatalog,
  getService,
  getStaff,
  listBookings,
  listServices,
  listStaff,
} from "@/lib/repositories";
import { addDaysToKey, localDateTimeToUtc, todayKey } from "@/lib/time";
import { createFixture, destroyFixtures, type Fixture } from "../helpers/fixtures";

const IST = "Asia/Kolkata";

describe("tenant isolation", () => {
  let salon: Fixture;
  let clinic: Fixture;
  let slotStart: Date;

  beforeAll(async () => {
    salon = await createFixture({ name: "Isolation Salon" });
    clinic = await createFixture({ name: "Isolation Clinic" });
    const key = addDaysToKey(todayKey(IST), 5);
    slotStart = localDateTimeToUtc(key, 11 * 60, IST);
  });

  afterAll(async () => {
    if (salon && clinic) await destroyFixtures([salon, clinic]);
  });

  it("scopes catalog reads to the tenant", async () => {
    expect(await getService(salon.tenant.id, clinic.service.id)).toBeNull();
    expect(await getStaff(salon.tenant.id, clinic.staff.id)).toBeNull();

    const salonServices = await listServices(salon.tenant.id);
    expect(salonServices.map((service) => service.id)).toEqual([salon.service.id]);

    const salonStaff = await listStaff(salon.tenant.id);
    expect(salonStaff.map((member) => member.id)).toEqual([salon.staff.id]);

    const catalog = await getBusinessWithCatalog(salon.tenant.slug);
    expect(catalog?.services.map((service) => service.id)).toEqual([salon.service.id]);
    expect(catalog?.staff.map((member) => member.id)).toEqual([salon.staff.id]);
  });

  it("rejects availability lookups that mix tenants", async () => {
    const dateKey = addDaysToKey(todayKey(IST), 3);

    await expect(
      getAvailability({ slug: salon.tenant.slug, serviceId: clinic.service.id, dateKey }),
    ).rejects.toMatchObject({ status: 404 });

    await expect(
      getAvailability({
        slug: salon.tenant.slug,
        serviceId: salon.service.id,
        dateKey,
        staffId: clinic.staff.id,
      }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("rejects a booking that uses another tenant's service or staff", async () => {
    await expect(
      createBooking({
        slug: salon.tenant.slug,
        serviceId: clinic.service.id,
        staffId: clinic.staff.id,
        startAt: slotStart,
        name: "Cross Tenant",
        phone: "9876500001",
      }),
    ).rejects.toMatchObject({ status: 404 });

    await expect(
      createBooking({
        slug: salon.tenant.slug,
        serviceId: salon.service.id,
        staffId: clinic.staff.id,
        startAt: slotStart,
        name: "Cross Tenant",
        phone: "9876500001",
      }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("only returns bookings through the matching tenant scope", async () => {
    const created = await createBooking({
      slug: salon.tenant.slug,
      serviceId: salon.service.id,
      staffId: salon.staff.id,
      startAt: slotStart,
      name: "Salon Customer",
      phone: "9876500002",
    });

    const salonBookings = await listBookings(salon.tenant.id);
    const clinicBookings = await listBookings(clinic.tenant.id);

    expect(salonBookings.map((booking) => booking.id)).toContain(created.id);
    expect(clinicBookings.map((booking) => booking.id)).not.toContain(created.id);
    expect(clinicBookings).toHaveLength(0);

    expect(await prisma.booking.findFirst({ where: { id: created.id, tenantId: clinic.tenant.id } })).toBeNull();
  });

  it("does not expose another tenant's booking through scoped reads", async () => {
    const created = await createBooking({
      slug: clinic.tenant.slug,
      serviceId: clinic.service.id,
      staffId: clinic.staff.id,
      startAt: slotStart,
      name: "Clinic Customer",
      phone: "9876500003",
    });

    const scoped = await listBookings(salon.tenant.id);
    expect(scoped.map((booking) => booking.id)).not.toContain(created.id);
  });
});

describe("API error shape", () => {
  it("carries an HTTP status for route handlers", () => {
    const error = new ApiError(409, "nope");
    expect(error.status).toBe(409);
    expect(error.message).toBe("nope");
  });
});
