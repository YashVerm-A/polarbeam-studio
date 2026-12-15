import { getServerSession } from "next-auth";
import { ZodError } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function getSession() {
  return getServerSession(authOptions);
}

/**
 * Returns the owner session only if the user still exists, belongs to the same
 * tenant, and has not changed their password since the token was issued.
 */
export async function requireOwner() {
  const session = await getSession();
  if (!session?.user?.id || !session.user.tenantId) {
    return null;
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { tenantId: true, sessionVersion: true },
  });
  if (
    !user ||
    user.tenantId !== session.user.tenantId ||
    user.sessionVersion !== session.user.sessionVersion
  ) {
    return null;
  }
  return session;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function jsonError(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json(
      { error: error.message, details: error.details ?? null },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    return Response.json(
      {
        error: "Please check the highlighted fields.",
        details: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
      },
      { status: 400 },
    );
  }
  console.error("[api]", error);
  return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "local";
}
