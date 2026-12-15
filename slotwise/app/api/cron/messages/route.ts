import type { NextRequest } from "next/server";
import { withCronLock } from "@/lib/jobs/cron-lock";
import { dispatchDueMessages, expirePendingBookings, queueWinbackMessages } from "@/lib/jobs/messages";

export const dynamic = "force-dynamic";

async function run(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  }
  const header = request.headers.get("authorization") ?? "";
  if (header !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const url = new URL(request.url);
  const winback = url.searchParams.get("winback") === "1";

  const lock = await withCronLock(async () => {
    const expired = await expirePendingBookings();
    const dispatched = await dispatchDueMessages();
    const winbackResult = winback ? await queueWinbackMessages() : null;
    return { expired, dispatched, winback: winbackResult };
  });

  if (!lock.acquired) {
    return Response.json({ ok: true, skipped: true, at: new Date().toISOString() });
  }

  return Response.json({ ok: true, at: new Date().toISOString(), ...lock.result });
}

export async function GET(request: NextRequest) {
  return run(request);
}

export async function POST(request: NextRequest) {
  return run(request);
}
