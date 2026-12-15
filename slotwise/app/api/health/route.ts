import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json(
      { ok: true, service: "slotwise", timestamp: new Date().toISOString() },
      { headers },
    );
  } catch {
    console.error("[health] database check failed");
    return Response.json({ ok: false, service: "slotwise" }, { status: 503, headers });
  }
}
