import { z } from "zod";
import type { NextRequest } from "next/server";
import { jsonError, requireOwner } from "@/lib/auth-guard";
import { listHolidays } from "@/lib/repositories";
import { createHoliday, deleteHoliday } from "@/lib/repositories/manage";
import { dateKeySchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

const holidaySchema = z.object({
  dateKey: dateKeySchema,
  staffId: z.string().optional(),
  reason: z.string().trim().max(200).optional(),
});

export async function GET() {
  try {
    const session = await requireOwner();
    if (!session?.user?.tenantId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    return Response.json({ holidays: await listHolidays(session.user.tenantId) });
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
    const input = holidaySchema.parse(await request.json());
    const holiday = await createHoliday(session.user.tenantId, input);
    return Response.json({ holiday }, { status: 201 });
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
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return Response.json({ error: "Holiday id is required." }, { status: 400 });
    return Response.json(await deleteHoliday(session.user.tenantId, id));
  } catch (error) {
    return jsonError(error);
  }
}
