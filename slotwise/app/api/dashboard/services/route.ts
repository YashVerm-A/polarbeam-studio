import type { NextRequest } from "next/server";
import { jsonError, requireOwner } from "@/lib/auth-guard";
import { createService, deleteService, updateService } from "@/lib/repositories/manage";
import { listServices } from "@/lib/repositories";
import { serviceInputSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    return Response.json({ services: await listServices(session.user.tenantId) });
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
    const input = serviceInputSchema.parse(await request.json());
    const service = await createService(session.user.tenantId, {
      ...input,
      description: input.description || undefined,
    });
    return Response.json({ service }, { status: 201 });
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
    const serviceId = String(body?.id ?? "");
    if (!serviceId) return Response.json({ error: "Service id is required." }, { status: 400 });
    const input = serviceInputSchema.parse(body);
    const service = await updateService(session.user.tenantId, serviceId, {
      ...input,
      description: input.description || undefined,
    });
    return Response.json({ service });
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
    const serviceId = url.searchParams.get("id");
    if (!serviceId) return Response.json({ error: "Service id is required." }, { status: 400 });
    return Response.json(await deleteService(session.user.tenantId, serviceId));
  } catch (error) {
    return jsonError(error);
  }
}
