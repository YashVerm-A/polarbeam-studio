import type { NextRequest } from "next/server";
import { jsonError, requireOwner } from "@/lib/auth-guard";
import { listStaff } from "@/lib/repositories";
import { createStaff, deleteStaff, updateStaff } from "@/lib/repositories/manage";
import { staffInputSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    return Response.json({ staff: await listStaff(session.user.tenantId) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const input = staffInputSchema.parse(await request.json());
    const staff = await createStaff(session.user.tenantId, {
      ...input,
      title: input.title || undefined,
      bio: input.bio || undefined,
    });
    return Response.json({ staff }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const body = await request.json();
    const staffId = String(body?.id ?? "");
    if (!staffId) return Response.json({ error: "Staff id is required." }, { status: 400 });
    const input = staffInputSchema.parse(body);
    const staff = await updateStaff(session.user.tenantId, staffId, {
      ...input,
      title: input.title || undefined,
      bio: input.bio || undefined,
    });
    return Response.json({ staff });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    const url = new URL(request.url);
    const staffId = url.searchParams.get("id");
    if (!staffId) return Response.json({ error: "Staff id is required." }, { status: 400 });
    return Response.json(await deleteStaff(session.user.tenantId, staffId));
  } catch (error) {
    return jsonError(error);
  }
}
