import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { hospitals } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const updateHospitalSchema = z.object({
  name: z.string().trim().min(2).optional(),
  code: z.string().trim().max(30).optional().nullable(),
  location: z.string().trim().max(200).optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ hospitalId: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !user.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { hospitalId } = await context.params;
  const body = await request.json();
  const parsed = updateHospitalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [updated] = await db
    .update(hospitals)
    .set({
      ...parsed.data,
      updatedAt: new Date(),
    })
    .where(eq(hospitals.id, hospitalId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Hospital not found" }, { status: 404 });
  }

  await writeAuditLog({
    actorUserId: user.id,
    hospitalId: updated.id,
    entityType: "HOSPITAL",
    entityId: updated.id,
    action: "UPDATE_HOSPITAL",
    details: parsed.data,
  });

  return NextResponse.json({ hospital: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ hospitalId: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !user.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { hospitalId } = await context.params;
  const db = getDb();
  const [deleted] = await db
    .delete(hospitals)
    .where(eq(hospitals.id, hospitalId))
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Hospital not found" }, { status: 404 });
  }

  await writeAuditLog({
    actorUserId: user.id,
    hospitalId: deleted.id,
    entityType: "HOSPITAL",
    entityId: deleted.id,
    action: "DELETE_HOSPITAL",
    details: { name: deleted.name },
  });

  return NextResponse.json({ ok: true });
}
