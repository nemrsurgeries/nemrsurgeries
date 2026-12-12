import { NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { hospitals, patientAttachments, patients, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { buildAttachmentOpenPath } from "@/lib/pdf-link";
import { writeAuditLog } from "@/lib/audit";
import { syncPatientSummaryToGoogleDrive } from "@/lib/google-drive";
import { patientPayloadSchema } from "@/lib/validators";

export async function GET(
  _request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hospitalId, patientId } = await context.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();
  const [patient] = await db
    .select()
    .from(patients)
    .where(
      and(
        eq(patients.id, patientId),
        eq(patients.hospitalId, hospitalId),
        isNull(patients.deletedAt)
      )
    )
    .limit(1);

  if (!patient) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  const [creator] = patient.createdBy
    ? await db
        .select({ fullName: users.fullName, username: users.username })
        .from(users)
        .where(eq(users.id, patient.createdBy))
        .limit(1)
    : [];

  const [updater] = patient.updatedBy
    ? await db
        .select({ fullName: users.fullName, username: users.username })
        .from(users)
        .where(eq(users.id, patient.updatedBy))
        .limit(1)
    : [];

  const rawAttachments = await db
    .select()
    .from(patientAttachments)
    .where(
      and(
        eq(patientAttachments.patientId, patientId),
        eq(patientAttachments.hospitalId, hospitalId)
      )
    )
    .orderBy(desc(patientAttachments.createdAt));

  const attachments = rawAttachments.map((att) => ({
    ...att,
    url: buildAttachmentOpenPath({
      hospitalId,
      patientId,
      attachmentId: att.id,
    }),
  }));

  return NextResponse.json({
    patient: {
      ...patient,
      createdByName: creator?.fullName ?? "Unknown",
      updatedByName: updater?.fullName ?? "Unknown",
    },
    attachments,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hospitalId, patientId } = await context.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = patientPayloadSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid patient data" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [updated] = await db
    .update(patients)
    .set({
      ...parsed.data,
      updatedBy: user.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(patients.id, patientId),
        eq(patients.hospitalId, hospitalId),
        isNull(patients.deletedAt)
      )
    )
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  await writeAuditLog({
    actorUserId: user.id,
    hospitalId,
    entityType: "PATIENT",
    entityId: updated.id,
    action: "UPDATE_PATIENT",
    details: { patientName: updated.patientName },
  });

  const [hospital] = await db
    .select({ name: hospitals.name })
    .from(hospitals)
    .where(eq(hospitals.id, hospitalId))
    .limit(1);

  const googleDriveSynced = await syncPatientSummaryToGoogleDrive({
    userId: user.id,
    hospitalName: hospital?.name || "Hospital",
    patient: updated,
  });

  return NextResponse.json({ patient: updated, googleDriveSynced });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hospitalId, patientId } = await context.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();
  const [deleted] = await db
    .update(patients)
    .set({
      deletedAt: new Date(),
      deletedBy: user.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(patients.id, patientId),
        eq(patients.hospitalId, hospitalId),
        isNull(patients.deletedAt)
      )
    )
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  await writeAuditLog({
    actorUserId: user.id,
    hospitalId,
    entityType: "PATIENT",
    entityId: deleted.id,
    action: "DELETE_PATIENT",
    details: { patientName: deleted.patientName, mrnId: deleted.mrnId },
  });

  return NextResponse.json({ ok: true });
}
