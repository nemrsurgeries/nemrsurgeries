import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  hospitals,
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
import { getUserHospitals, type AuthUser } from "@/lib/auth";

export interface ScheduleCaseItem {
  id: string;
  slug: string | null;
  hospitalId: string;
  hospitalSlug: string | null;
  hospitalName: string;
  patientName: string;
  age: number | null;
  mrnId: string | null;
  limbDominance: LimbDominance | null;
  fractureDescription: string | null;
  dateOfAdmission: string | null;
  doctorRole: DoctorCaseRole | null;
  doctorRoleOther: string | null;
  diabetesStatus: DiabetesStatus | null;
  hba1c: string | null;
  rtaFastScanPerformed: boolean;
  rtaSurgicallyFree: boolean;
  preReductionXrayReviewed: boolean;
  postReductionXrayReviewed: boolean;
  followupXrayReviewed: boolean;
  ctScanEvaluated: boolean;
  virologyChecked: boolean;
  ecgStatus: EcgStatus;
  echoPerformed: boolean;
  anestheticClearance: AnestheticClearance | null;
  fundingStatus: FundingStatus | null;
  caseStatus: CaseStatus;
  scheduledSurgeryDate: string | null;
  createdByName: string;
  createdByAvatarUrl: string | null;
  createdByAvatarColor: string | null;
}

export async function listUserScheduleCases(user: AuthUser): Promise<{
  hospitals: { id: string; name: string; slug: string | null }[];
  cases: ScheduleCaseItem[];
}> {
  const userHospitals = await getUserHospitals(user);
  if (userHospitals.length === 0) {
    return { hospitals: [], cases: [] };
  }

  const hospitalIds = userHospitals.map((h) => h.hospitalId);
  const db = getDb();

  const rows = await db
    .select({
      id: patients.id,
      slug: patients.slug,
      hospitalId: patients.hospitalId,
      hospitalSlug: hospitals.slug,
      hospitalName: hospitals.name,
      patientName: patients.patientName,
      age: patients.age,
      mrnId: patients.mrnId,
      limbDominance: patients.limbDominance,
      fractureDescription: patients.fractureDescription,
      dateOfAdmission: patients.dateOfAdmission,
      doctorRole: patients.doctorRole,
      doctorRoleOther: patients.doctorRoleOther,
      diabetesStatus: patients.diabetesStatus,
      hba1c: patients.hba1c,
      rtaFastScanPerformed: patients.rtaFastScanPerformed,
      rtaSurgicallyFree: patients.rtaSurgicallyFree,
      preReductionXrayReviewed: patients.preReductionXrayReviewed,
      postReductionXrayReviewed: patients.postReductionXrayReviewed,
      followupXrayReviewed: patients.followupXrayReviewed,
      ctScanEvaluated: patients.ctScanEvaluated,
      virologyChecked: patients.virologyChecked,
      ecgStatus: patients.ecgStatus,
      echoPerformed: patients.echoPerformed,
      anestheticClearance: patients.anestheticClearance,
      fundingStatus: patients.fundingStatus,
      caseStatus: patients.caseStatus,
      scheduledSurgeryDate: patients.scheduledSurgeryDate,
      createdByName: users.fullName,
      createdByAvatarUrl: users.avatarUrl,
      createdByAvatarColor: users.avatarColor,
    })
    .from(patients)
    .innerJoin(hospitals, eq(patients.hospitalId, hospitals.id))
    .leftJoin(users, eq(patients.createdBy, users.id))
    .where(
      and(
        inArray(patients.hospitalId, hospitalIds),
        isNull(patients.deletedAt),
        eq(hospitals.isActive, true)
      )
    )
    .orderBy(asc(patients.scheduledSurgeryDate), asc(patients.patientName));

  return {
    hospitals: userHospitals
      .map((h) => ({
        id: h.hospitalId,
        name: h.hospitalName,
        slug: h.hospitalSlug,
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    cases: rows.map((r) => ({
      ...r,
      createdByName: r.createdByName ?? "Unknown",
      createdByAvatarUrl: r.createdByAvatarUrl ?? null,
      createdByAvatarColor: r.createdByAvatarColor ?? null,
    })),
  };
}
