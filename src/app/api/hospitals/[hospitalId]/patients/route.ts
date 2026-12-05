import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { patients } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { listHospitalPatients } from "@/lib/patients-query";
import { generateUniquePatientSlug } from "@/lib/slugs";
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
  const limitParam = url.searchParams.get("limit");
  const offsetParam = url.searchParams.get("offset");

  const list = await listHospitalPatients(hospitalId, {
    q,
    clearance,
    funding,
    limit: limitParam ? Number(limitParam) || 200 : 200,
    offset: offsetParam ? Number(offsetParam) || 0 : 0,
  });

  return NextResponse.json({ patients: list });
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
  const slug = await generateUniquePatientSlug();
  const [created] = await db
    .insert(patients)
    .values({
      ...parsed.data,
      slug,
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
