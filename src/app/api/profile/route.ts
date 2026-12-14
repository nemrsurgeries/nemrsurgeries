import { NextResponse } from "next/server";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { patients, sessions, users } from "@/db/schema";
import { getCurrentUser, getUserHospitals } from "@/lib/auth";
import { updateProfileSchema } from "@/lib/validators";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    const now = new Date();

    const [hospitals, [patientStats], [sessionStats]] = await Promise.all([
      getUserHospitals(user),
      db
        .select({
          createdCount: sql<number>`count(*) filter (where ${patients.createdBy} = ${user.id})::int`,
          updatedCount: sql<number>`count(*) filter (where ${patients.updatedBy} = ${user.id} or ${patients.createdBy} = ${user.id})::int`,
        })
        .from(patients)
        .where(
          and(
            isNull(patients.deletedAt),
            or(eq(patients.createdBy, user.id), eq(patients.updatedBy, user.id))
          )
        ),
      db
        .select({
          activeCount: sql<number>`count(*)::int`,
        })
        .from(sessions)
        .where(and(eq(sessions.userId, user.id), gt(sessions.expiresAt, now))),
    ]);

    return NextResponse.json({
      user,
      hospitals,
      stats: {
        patientsCreated: patientStats?.createdCount ?? 0,
        patientsTouched: patientStats?.updatedCount ?? 0,
        activeSessions: sessionStats?.activeCount ?? 1,
      },
    });
  } catch (err) {
    console.error("GET /api/profile error:", err);
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const db = getDb();

    const [updated] = await db
      .update(users)
      .set({
        fullName: data.fullName,
        title: data.title || null,
        subspecialty: data.subspecialty || null,
        email: data.email || null,
        phone: data.phone || null,
        bio: data.bio || null,
        defaultDoctorRole: data.defaultDoctorRole || null,
        avatarColor: data.avatarColor || null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning({
        id: users.id,
        username: users.username,
        fullName: users.fullName,
        isSuperAdmin: users.isSuperAdmin,
        isActive: users.isActive,
        title: users.title,
        subspecialty: users.subspecialty,
        email: users.email,
        phone: users.phone,
        bio: users.bio,
        defaultDoctorRole: users.defaultDoctorRole,
        avatarColor: users.avatarColor,
        createdAt: users.createdAt,
      });

    await writeAuditLog({
      actorUserId: user.id,
      entityType: "USER",
      entityId: user.id,
      action: "PROFILE_UPDATED",
      details: {
        fullName: updated.fullName,
        title: updated.title,
        subspecialty: updated.subspecialty,
        defaultDoctorRole: updated.defaultDoctorRole,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("PATCH /api/profile error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
