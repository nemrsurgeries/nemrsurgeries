import { NextResponse } from "next/server";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { patients, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { isUuid, resolveHospital } from "@/lib/slugs";
import { writeAuditLog } from "@/lib/audit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ hospitalId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { hospitalId: hospitalParam } = await context.params;
    const hospital = await resolveHospital(hospitalParam);
    if (!hospital) {
      return NextResponse.json({ error: "Hospital not found" }, { status: 404 });
    }

    const access = await verifyHospitalAccess(user, hospital.id);
    if (!access.allowed || (access.role !== "SUPERVISOR" && access.role !== "SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Only Supervisors and Super Admins can view deleted records." },
        { status: 403 }
      );
    }

    const db = getDb();
    const rows = await db
      .select({
        id: patients.id,
        patientName: patients.patientName,
        age: patients.age,
        mrnId: patients.mrnId,
        fractureDescription: patients.fractureDescription,
        deletedAt: patients.deletedAt,
        deletedByName: users.fullName,
      })
      .from(patients)
      .leftJoin(users, eq(patients.deletedBy, users.id))
      .where(
        and(eq(patients.hospitalId, hospital.id), isNotNull(patients.deletedAt))
      )
      .orderBy(desc(patients.deletedAt));

    return NextResponse.json({
      deletedPatients: rows.map((r) => ({
        id: r.id,
        patientName: r.patientName,
        age: r.age,
        mrnId: r.mrnId,
        fractureDescription: r.fractureDescription,
        deletedAt: r.deletedAt ? r.deletedAt.toISOString() : null,
        deletedByName: r.deletedByName ?? "Unknown",
      })),
    });
  } catch (err) {
    console.error("GET hospital trash error:", err);
    return NextResponse.json(
      { error: "Failed to load deleted patients" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ hospitalId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { hospitalId: hospitalParam } = await context.params;
    const hospital = await resolveHospital(hospitalParam);
    if (!hospital) {
      return NextResponse.json({ error: "Hospital not found" }, { status: 404 });
    }

    const access = await verifyHospitalAccess(user, hospital.id);
    if (!access.allowed || (access.role !== "SUPERVISOR" && access.role !== "SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Only Supervisors and Super Admins can restore deleted records." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const patientId = typeof body?.patientId === "string" ? body.patientId : "";
    if (!isUuid(patientId)) {
      return NextResponse.json({ error: "Valid patientId is required" }, { status: 400 });
    }

    const db = getDb();
    const [restored] = await db
      .update(patients)
      .set({
        deletedAt: null,
        deletedBy: null,
        updatedBy: user.id,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(patients.id, patientId),
          eq(patients.hospitalId, hospital.id),
          isNotNull(patients.deletedAt)
        )
      )
      .returning({ id: patients.id, patientName: patients.patientName });

    if (!restored) {
      return NextResponse.json(
        { error: "Deleted patient not found" },
        { status: 404 }
      );
    }

    await writeAuditLog({
      actorUserId: user.id,
      hospitalId: hospital.id,
      entityType: "PATIENT",
      entityId: restored.id,
      action: "RESTORE_PATIENT",
      details: { patientName: restored.patientName },
    });

    return NextResponse.json({ ok: true, patient: restored });
  } catch (err) {
    console.error("POST hospital trash restore error:", err);
    return NextResponse.json(
      { error: "Failed to restore patient" },
      { status: 500 }
    );
  }
}
