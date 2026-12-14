import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { hospitalId, patientId } = await context.params;
    const access = await verifyHospitalAccess(user, hospitalId);
    if (!access.allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const db = getDb();
    const rows = await db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        details: auditLogs.details,
        createdAt: auditLogs.createdAt,
        actorName: users.fullName,
        actorTitle: users.title,
        actorAvatarColor: users.avatarColor,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorUserId, users.id))
      .where(
        and(eq(auditLogs.hospitalId, hospitalId), eq(auditLogs.entityId, patientId))
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(50);

    return NextResponse.json({
      activity: rows.map((r) => ({
        id: r.id,
        action: r.action,
        entityType: r.entityType,
        details: r.details ?? {},
        createdAt: r.createdAt.toISOString(),
        actorName: r.actorName ?? "System",
        actorTitle: r.actorTitle ?? null,
        actorAvatarColor: r.actorAvatarColor ?? null,
      })),
    });
  } catch (err) {
    console.error("GET patient activity error:", err);
    return NextResponse.json(
      { error: "Failed to load activity history" },
      { status: 500 }
    );
  }
}
