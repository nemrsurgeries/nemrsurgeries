import { NextResponse } from "next/server";
import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { patientAttachments, patients, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { patientPayloadSchema } from "@/lib/validators";

export async function GET(
  request: Request,
  context: { params: Promise<{ hospitalId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hospitalId } = await context.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() || "";
  const clearance = url.searchParams.get("clearance") || "";
  const funding = url.searchParams.get("funding") || "";

  const db = getDb();
  const conditions = [
    eq(patients.hospitalId, hospitalId),
    isNull(patients.deletedAt),
  ];

  if (q) {
    conditions.push(
      or(
        ilike(patients.patientName, `%${q}%`),
        ilike(patients.mrnId, `%${q}%`),
        ilike(patients.phoneNo, `%${q}%`),
        ilike(patients.fractureDescription, `%${q}%`)
      )!
    );
  }
  if (clearance === "APPROVED" || clearance === "PENDING_NOT_FIT") {
    conditions.push(eq(patients.anestheticClearance, clearance));
  }
  if (
    funding === "NAFAKET_EL_DAWLA" ||
    funding === "INSURANCE_VOUCHER" ||
    funding === "PRIVATE_PAID" ||
    funding === "PRIVATE_PENDING"
  ) {
    conditions.push(eq(patients.fundingStatus, funding));
  }

  const rows = await db
    .select({
      patient: patients,
      createdByName: users.fullName,
    })
    .from(patients)
    .leftJoin(users, eq(patients.createdBy, users.id))
    .where(and(...conditions))
    .orderBy(desc(patients.updatedAt));

  const counts = await db
    .select({
      patientId: patientAttachments.patientId,
      count: sql<number>`count(*)::int`,
    })
    .from(patientAttachments)
    .where(eq(patientAttachments.hospitalId, hospitalId))
    .groupBy(patientAttachments.patientId);

  const countMap = new Map(counts.map((c) => [c.patientId, c.count]));

  return NextResponse.json({
    patients: rows.map((r) => ({
      ...r.patient,
      createdByName: r.createdByName ?? "Unknown",
      attachmentCount: countMap.get(r.patient.id) ?? 0,
    })),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ hospitalId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hospitalId } = await context.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = patientPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid patient data" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [created] = await db
    .insert(patients)
    .values({
      ...parsed.data,
      hospitalId,
      createdBy: user.id,
      updatedBy: user.id,
    })
    .returning();

  await writeAuditLog({
    actorUserId: user.id,
    hospitalId,
    entityType: "PATIENT",
    entityId: created.id,
    action: "CREATE_PATIENT",
    details: { patientName: created.patientName, mrnId: created.mrnId },
  });

  return NextResponse.json({ patient: created }, { status: 201 });
}
