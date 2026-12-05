import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { hospitalMemberships } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const assignSchema = z.object({
  hospitalId: z.string().uuid(),
  userId: z.string().uuid(),
  role: z.enum(["SUPERVISOR", "DOCTOR"]),
});

export async function POST(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || !admin.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = assignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [membership] = await db
    .insert(hospitalMemberships)
    .values({
      hospitalId: parsed.data.hospitalId,
      userId: parsed.data.userId,
      role: parsed.data.role,
      assignedBy: admin.id,
    })
    .onConflictDoUpdate({
      target: [hospitalMemberships.hospitalId, hospitalMemberships.userId],
      set: {
        role: parsed.data.role,
        assignedBy: admin.id,
      },
    })
    .returning();

  await writeAuditLog({
    actorUserId: admin.id,
    hospitalId: parsed.data.hospitalId,
    entityType: "MEMBERSHIP",
    entityId: membership.id,
    action: "ASSIGN_MEMBERSHIP",
    details: parsed.data,
  });

  return NextResponse.json({ membership }, { status: 201 });
}

export async function DELETE(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || !admin.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const hospitalId = url.searchParams.get("hospitalId");
  const userId = url.searchParams.get("userId");

  if (!hospitalId || !userId) {
    return NextResponse.json(
      { error: "hospitalId and userId are required" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [deleted] = await db
    .delete(hospitalMemberships)
    .where(
      and(
        eq(hospitalMemberships.hospitalId, hospitalId),
        eq(hospitalMemberships.userId, userId)
      )
    )
    .returning();

  if (deleted) {
    await writeAuditLog({
      actorUserId: admin.id,
      hospitalId,
      entityType: "MEMBERSHIP",
      entityId: deleted.id,
      action: "REVOKE_MEMBERSHIP",
      details: { hospitalId, userId },
    });
  }

  return NextResponse.json({ ok: true });
}
