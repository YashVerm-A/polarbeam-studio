import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { compare, hash } from "bcryptjs";
import { randomUUID } from "node:crypto";

const { getServerSessionMock } = vi.hoisted(() => ({
  getServerSessionMock: vi.fn(),
}));

vi.mock("next-auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-auth")>();
  return {
    ...actual,
    getServerSession: (...args: unknown[]) => getServerSessionMock(...args),
  };
});

import { POST as changePassword } from "@/app/api/dashboard/security/password/route";
import { requireOwner } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { resetRateLimits } from "@/lib/rate-limit";
import { createFixture, destroyFixtures, type Fixture } from "../helpers/fixtures";

const TEMP_PASSWORD = "temp-password-1";
const NEW_PASSWORD = "a-strong-new-password";

function sessionFor(input: {
  userId: string;
  tenantId: string;
  version: number;
}) {
  return {
    user: {
      id: input.userId,
      tenantId: input.tenantId,
      role: "OWNER",
      sessionVersion: input.version,
      email: `owner-${randomUUID().slice(0, 6)}@example.test`,
      name: "Test Owner",
    },
    expires: new Date(Date.now() + 60_000).toISOString(),
  };
}

describe("account security and session versioning", () => {
  let fixture: Fixture;
  let user: { id: string; email: string };

  beforeAll(async () => {
    fixture = await createFixture({ name: "Security Fixture" });
    const email = `owner-${randomUUID().slice(0, 8)}@example.test`;
    const created = await prisma.user.create({
      data: {
        tenantId: fixture.tenant.id,
        email,
        name: "Test Owner",
        passwordHash: await hash(TEMP_PASSWORD, 10),
        role: "OWNER",
      },
    });
    user = { id: created.id, email };
  });

  beforeEach(async () => {
    resetRateLimits();
    getServerSessionMock.mockReset();
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hash(TEMP_PASSWORD, 10), sessionVersion: 0 },
    });
  });

  afterAll(async () => {
    await destroyFixtures([fixture]);
  });

  function passwordRequest(body: Record<string, unknown>) {
    return changePassword(
      new NextRequest("http://localhost:3100/api/dashboard/security/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  }

  it("requireOwner returns null without a session", async () => {
    getServerSessionMock.mockResolvedValue(null);
    expect(await requireOwner()).toBeNull();
  });

  it("requireOwner accepts a session whose version matches the database", async () => {
    const session = sessionFor({ userId: user.id, tenantId: fixture.tenant.id, version: 0 });
    getServerSessionMock.mockResolvedValue(session);
    const resolved = await requireOwner();
    expect(resolved?.user.id).toBe(user.id);
  });

  it("requireOwner rejects a session whose version is stale after a version bump", async () => {
    const session = sessionFor({ userId: user.id, tenantId: fixture.tenant.id, version: 0 });
    getServerSessionMock.mockResolvedValue(session);
    expect(await requireOwner()).not.toBeNull();

    await prisma.user.update({
      where: { id: user.id },
      data: { sessionVersion: { increment: 1 } },
    });

    expect(await requireOwner()).toBeNull();

    const fresh = sessionFor({ userId: user.id, tenantId: fixture.tenant.id, version: 1 });
    getServerSessionMock.mockResolvedValue(fresh);
    expect(await requireOwner()).not.toBeNull();
  });

  it("requireOwner rejects a token for a different tenant", async () => {
    const session = sessionFor({ userId: user.id, tenantId: "some-other-tenant", version: 0 });
    getServerSessionMock.mockResolvedValue(session);
    expect(await requireOwner()).toBeNull();
  });

  it("rejects password change when the current password is wrong", async () => {
    getServerSessionMock.mockResolvedValue(
      sessionFor({ userId: user.id, tenantId: fixture.tenant.id, version: 0 }),
    );
    const response = await passwordRequest({
      currentPassword: "wrong-password",
      newPassword: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "Current password is incorrect." });

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.sessionVersion).toBe(0);
    expect(await compare(TEMP_PASSWORD, stored.passwordHash)).toBe(true);
  });

  it("rejects an invalid new password without changing the account", async () => {
    getServerSessionMock.mockResolvedValue(
      sessionFor({ userId: user.id, tenantId: fixture.tenant.id, version: 0 }),
    );
    const response = await passwordRequest({
      currentPassword: TEMP_PASSWORD,
      newPassword: "short",
      confirmPassword: "short",
    });
    expect(response.status).toBe(400);
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.sessionVersion).toBe(0);
    expect(await compare(TEMP_PASSWORD, stored.passwordHash)).toBe(true);
  });

  it("changes the password, bumps sessionVersion, and invalidates other sessions", async () => {
    const oldSession = sessionFor({ userId: user.id, tenantId: fixture.tenant.id, version: 0 });
    getServerSessionMock.mockResolvedValue(oldSession);

    const response = await passwordRequest({
      currentPassword: TEMP_PASSWORD,
      newPassword: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.sessionVersion).toBe(1);
    expect(await compare(TEMP_PASSWORD, stored.passwordHash)).toBe(false);
    expect(await compare(NEW_PASSWORD, stored.passwordHash)).toBe(true);

    // The JWT minted before the change carries version 0 and is now rejected.
    getServerSessionMock.mockResolvedValue(oldSession);
    expect(await requireOwner()).toBeNull();

    // A session minted after the change carries version 1 and is accepted.
    getServerSessionMock.mockResolvedValue(
      sessionFor({ userId: user.id, tenantId: fixture.tenant.id, version: 1 }),
    );
    expect(await requireOwner()).not.toBeNull();
  });
});
