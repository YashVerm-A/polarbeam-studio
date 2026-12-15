import type { NextRequest } from "next/server";
import { compare, hash } from "bcryptjs";
import { ApiError, jsonError, requireOwner } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { changePasswordSchema } from "@/lib/validation/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.id || !session.user.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }

    const limit = rateLimit(`password:${session.user.id}`, 5, 15 * 60 * 1000);
    if (!limit.success) return rateLimitResponse(limit);

    const input = changePasswordSchema.parse(await request.json());
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, tenantId: true, passwordHash: true },
    });
    if (!user || user.tenantId !== session.user.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }

    const valid = await compare(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new ApiError(400, "Current password is incorrect.");
    }

    const passwordHash = await hash(input.newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });

    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
