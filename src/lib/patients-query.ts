import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  patientAttachments,
  patients,
  users,
  type AnestheticClearance,
  type CaseStatus,
  type DiabetesStatus,
  type DoctorCaseRole,
  type EcgStatus,
  type FundingStatus,
  type LimbDominance,
} from "@/db/schema";

export interface PatientSummary {
  id: string;
  slug: string | null;
  patientName: string;
  age: number | null;
  phoneNo: string | null;
  mrnId: string | null;
  doctorRole: DoctorCaseRole | null;
  doctorRoleOther: string | null;
  limbDominance: LimbDominance | null;
  dateOfAdmission: string | null;
  fractureDescription: string | null;
  diabetesStatus: DiabetesStatus | null;
  preReductionXrayReviewed: boolean;
  postReductionXrayReviewed: boolean;
  ctScanEvaluated: boolean;
  virologyChecked: boolean;
  virologyOptions: string[];
  ecgStatus: EcgStatus;
  echoPerformed: boolean;
  anestheticClearance: AnestheticClearance | null;
  fundingStatus: FundingStatus | null;
  caseStatus: CaseStatus;
  scheduledSurgeryDate: string | null;
  createdByName: string;
  createdByAvatarUrl: string | null;
  createdByAvatarColor: string | null;
  attachmentCount: number;
  updatedAt: string;
}

export interface ListPatientsFilter {
  q?: string;
  clearance?: string;
  funding?: string;
  limit?: number;
  offset?: number;
}

export async function listHospitalPatients(
  hospitalId: string,
  filter: ListPatientsFilter = {}
): Promise<PatientSummary[]> {
  const db = getDb();
  const q = filter.q?.trim() || "";
  const clearance = filter.clearance || "";
  const funding = filter.funding || "";
  const limit = Math.min(Math.max(filter.limit ?? 200, 1), 500);
  const offset = Math.max(filter.offset ?? 0, 0);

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

  if (clearance === "APPROVED") {
    conditions.push(eq(patients.anestheticClearance, "APPROVED"));
  } else if (clearance === "PENDING_NOT_FIT") {
    conditions.push(
      or(
        eq(patients.anestheticClearance, "PENDING_NOT_FIT"),
        isNull(patients.anestheticClearance)
      )!
    );
  }

  if (
    funding === "NAFAKET_EL_DAWLA" ||
    funding === "INSURANCE_VOUCHER" ||
    funding === "PRIVATE_PAID" ||
    funding === "PRIVATE_PENDING"
  ) {
    conditions.push(eq(patients.fundingStatus, funding));
  }

  const [rows, counts] = await Promise.all([
    db
      .select({
        id: patients.id,
        slug: patients.slug,
        patientName: patients.patientName,
        age: patients.age,
        phoneNo: patients.phoneNo,
        mrnId: patients.mrnId,
        doctorRole: patients.doctorRole,
        doctorRoleOther: patients.doctorRoleOther,
        limbDominance: patients.limbDominance,
        dateOfAdmission: patients.dateOfAdmission,
        fractureDescription: patients.fractureDescription,
        diabetesStatus: patients.diabetesStatus,
        preReductionXrayReviewed: patients.preReductionXrayReviewed,
        postReductionXrayReviewed: patients.postReductionXrayReviewed,
        ctScanEvaluated: patients.ctScanEvaluated,
        virologyChecked: patients.virologyChecked,
        virologyOptions: patients.virologyOptions,
        ecgStatus: patients.ecgStatus,
        echoPerformed: patients.echoPerformed,
        anestheticClearance: patients.anestheticClearance,
        fundingStatus: patients.fundingStatus,
        caseStatus: patients.caseStatus,
        scheduledSurgeryDate: patients.scheduledSurgeryDate,
        updatedAt: patients.updatedAt,
        createdByName: users.fullName,
        createdByAvatarUrl: users.avatarUrl,
        createdByAvatarColor: users.avatarColor,
      })
      .from(patients)
      .leftJoin(users, eq(patients.createdBy, users.id))
      .where(and(...conditions))
      .orderBy(desc(patients.updatedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({
        patientId: patientAttachments.patientId,
        count: sql<number>`count(*)::int`,
      })
      .from(patientAttachments)
      .where(eq(patientAttachments.hospitalId, hospitalId))
      .groupBy(patientAttachments.patientId),
  ]);

  const countMap = new Map(counts.map((c) => [c.patientId, c.count]));

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    patientName: r.patientName,
    age: r.age,
    phoneNo: r.phoneNo,
    mrnId: r.mrnId,
    doctorRole: r.doctorRole,
    doctorRoleOther: r.doctorRoleOther,
    limbDominance: r.limbDominance,
    dateOfAdmission: r.dateOfAdmission,
    fractureDescription: r.fractureDescription,
    diabetesStatus: r.diabetesStatus,
    preReductionXrayReviewed: r.preReductionXrayReviewed,
    postReductionXrayReviewed: r.postReductionXrayReviewed,
    ctScanEvaluated: r.ctScanEvaluated,
    virologyChecked: r.virologyChecked,
    virologyOptions: r.virologyOptions ?? [],
    ecgStatus: r.ecgStatus,
    echoPerformed: r.echoPerformed,
    anestheticClearance: r.anestheticClearance,
    fundingStatus: r.fundingStatus,
    caseStatus: r.caseStatus,
    scheduledSurgeryDate: r.scheduledSurgeryDate,
    createdByName: r.createdByName ?? "Unknown",
    createdByAvatarUrl: r.createdByAvatarUrl ?? null,
    createdByAvatarColor: r.createdByAvatarColor ?? null,
    attachmentCount: countMap.get(r.id) ?? 0,
    updatedAt: r.updatedAt.toISOString(),
  }));
}
