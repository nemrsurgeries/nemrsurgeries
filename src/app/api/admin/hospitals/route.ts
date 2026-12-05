import { NextResponse } from "next/server";
import { desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { hospitalMemberships, hospitals, patients } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { generateUniqueHospitalSlug } from "@/lib/slugs";

const createHospitalSchema = z.object({
  name: z.string().trim().min(2, "Hospital name is required"),
  code: z.string().trim().max(30).optional().nullable(),
  location: z.string().trim().max(200).optional().nullable(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();
  const allHospitals = await db
    .select()
    .from(hospitals)
    .orderBy(desc(hospitals.createdAt));

  const memberCounts = await db
    .select({
      hospitalId: hospitalMemberships.hospitalId,
      count: sql<number>`count(*)::int`,
    })
    .from(hospitalMemberships)
    .groupBy(hospitalMemberships.hospitalId);

  const patientCounts = await db
    .select({
      hospitalId: patients.hospitalId,
      count: sql<number>`count(*)::int`,
    })
    .from(patients)
    .where(isNull(patients.deletedAt))
    .groupBy(patients.hospitalId);

  const memberMap = new Map(memberCounts.map((r) => [r.hospitalId, r.count]));
  const patientMap = new Map(patientCounts.map((r) => [r.hospitalId, r.count]));

  return NextResponse.json({
    hospitals: allHospitals.map((h) => ({
      ...h,
      memberCount: memberMap.get(h.id) ?? 0,
      patientCount: patientMap.get(h.id) ?? 0,
    })),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !user.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createHospitalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const db = getDb();
  const slug = await generateUniqueHospitalSlug(parsed.data.name);
  const [created] = await db
    .insert(hospitals)
    .values({
      slug,
      name: parsed.data.name,
      code: parsed.data.code || null,
      location: parsed.data.location || null,
      createdBy: user.id,
    })
    .returning();

  await writeAuditLog({
    actorUserId: user.id,
    hospitalId: created.id,
    entityType: "HOSPITAL",
    entityId: created.id,
    action: "CREATE_HOSPITAL",
    details: { name: created.name },
  });

  return NextResponse.json({ hospital: created }, { status: 201 });
}
