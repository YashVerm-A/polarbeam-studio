import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const jobs = vi.hoisted(() => ({
  expirePendingBookings: vi.fn(async () => 2),
  dispatchDueMessages: vi.fn(async () => 3),
  queueWinbackMessages: vi.fn(async () => 4),
}));

vi.mock("@/lib/jobs/messages", () => jobs);

import { GET as health } from "@/app/api/health/route";
import { GET as ping } from "@/app/api/ping/route";
import { GET as cron, POST as cronPost } from "@/app/api/cron/messages/route";
import { withCronLock } from "@/lib/jobs/cron-lock";

const originalSecret = process.env.CRON_SECRET;

describe("health and liveness endpoints", () => {
  it("GET /api/health checks the database and returns no-store JSON", async () => {
    const response = await health();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = (await response.json()) as { ok: boolean; service: string; timestamp: string };
    expect(body.ok).toBe(true);
    expect(body.service).toBe("slotwise");
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  });

  it("GET /api/ping returns ok without touching the database", async () => {
    const response = ping();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true });
  });
});

describe("cron route auth and locking", () => {
  afterEach(() => {
    jobs.expirePendingBookings.mockClear();
    jobs.dispatchDueMessages.mockClear();
    jobs.queueWinbackMessages.mockClear();
  });

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
  });

  function request(url: string, token?: string) {
    return new NextRequest(url, {
      method: "GET",
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  }

  it("returns 503 when CRON_SECRET is not configured", async () => {
    delete process.env.CRON_SECRET;
    const response = await cron(request("http://localhost:3100/api/cron/messages", "anything"));
    expect(response.status).toBe(503);
    expect(jobs.dispatchDueMessages).not.toHaveBeenCalled();
  });

  it("returns 401 without the bearer secret or with a wrong one", async () => {
    process.env.CRON_SECRET = "test-cron-secret";

    const missing = await cron(request("http://localhost:3100/api/cron/messages"));
    expect(missing.status).toBe(401);

    const wrong = await cron(request("http://localhost:3100/api/cron/messages", "wrong-secret"));
    expect(wrong.status).toBe(401);
    expect(jobs.dispatchDueMessages).not.toHaveBeenCalled();
  });

  it("runs the jobs with the right secret and supports the winback flag", async () => {
    process.env.CRON_SECRET = "test-cron-secret";

    const response = await cron(request("http://localhost:3100/api/cron/messages", "test-cron-secret"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, expired: 2, dispatched: 3, winback: null });

    const winback = await cronPost(
      request("http://localhost:3100/api/cron/messages?winback=1", "test-cron-secret"),
    );
    expect(winback.status).toBe(200);
    expect(await winback.json()).toMatchObject({ ok: true, winback: 4 });
    expect(jobs.queueWinbackMessages).toHaveBeenCalledOnce();
  });

  it("skips overlapping runs while the advisory lock is held", async () => {
    let release!: () => void;
    const blocker = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered!: () => void;
    const enteredPromise = new Promise<void>((resolve) => {
      entered = resolve;
    });

    const first = withCronLock(async () => {
      entered();
      await blocker;
      return "first";
    });
    await enteredPromise;

    const second = await withCronLock(async () => "second");
    expect(second).toEqual({ acquired: false });

    release();
    await expect(first).resolves.toEqual({ acquired: true, result: "first" });

    const third = await withCronLock(async () => "third");
    expect(third).toEqual({ acquired: true, result: "third" });
  });
});
