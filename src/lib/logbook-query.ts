import { and, desc, eq, isNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  hospitals,
  patients,
  type AnestheticClearance,
  type DiabetesStatus,
  type DoctorCaseRole,
  type EcgStatus,
  type FundingStatus,
} from "@/db/schema";

export interface LogbookCaseItem {
  id: string;
  slug: string | null;
  hospitalId: string;
  hospitalSlug: string | null;
  hospitalName: string;
  hospitalCode: string | null;
  patientName: string;
  age: number | null;
  mrnId: string | null;
  dateOfAdmission: string | null;
  dateOfFracture: string | null;
  fractureDescription: string | null;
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
  isCreator: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function listUserLogbookCases(
  userId: string
): Promise<LogbookCaseItem[]> {
  const db = getDb();

  const rows = await db
    .select({
      id: patients.id,
      slug: patients.slug,
      hospitalId: patients.hospitalId,
      hospitalSlug: hospitals.slug,
      hospitalName: hospitals.name,
      hospitalCode: hospitals.code,
      patientName: patients.patientName,
      age: patients.age,
      mrnId: patients.mrnId,
      dateOfAdmission: patients.dateOfAdmission,
      dateOfFracture: patients.dateOfFracture,
      fractureDescription: patients.fractureDescription,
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
      createdBy: patients.createdBy,
      createdAt: patients.createdAt,
      updatedAt: patients.updatedAt,
    })
    .from(patients)
    .innerJoin(hospitals, eq(patients.hospitalId, hospitals.id))
    .where(
      and(
        isNull(patients.deletedAt),
        eq(hospitals.isActive, true),
        or(eq(patients.createdBy, userId), eq(patients.updatedBy, userId))
      )
    )
    .orderBy(desc(patients.updatedAt));

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    hospitalId: r.hospitalId,
    hospitalSlug: r.hospitalSlug,
    hospitalName: r.hospitalName,
    hospitalCode: r.hospitalCode,
    patientName: r.patientName,
    age: r.age,
    mrnId: r.mrnId,
    dateOfAdmission: r.dateOfAdmission,
    dateOfFracture: r.dateOfFracture,
    fractureDescription: r.fractureDescription,
    doctorRole: r.doctorRole,
    doctorRoleOther: r.doctorRoleOther,
    diabetesStatus: r.diabetesStatus,
    hba1c: r.hba1c,
    rtaFastScanPerformed: r.rtaFastScanPerformed,
    rtaSurgicallyFree: r.rtaSurgicallyFree,
    preReductionXrayReviewed: r.preReductionXrayReviewed,
    postReductionXrayReviewed: r.postReductionXrayReviewed,
    followupXrayReviewed: r.followupXrayReviewed,
    ctScanEvaluated: r.ctScanEvaluated,
    virologyChecked: r.virologyChecked,
    ecgStatus: r.ecgStatus,
    echoPerformed: r.echoPerformed,
    anestheticClearance: r.anestheticClearance,
    fundingStatus: r.fundingStatus,
    isCreator: r.createdBy === userId,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export function filterLogbookCases(
  items: LogbookCaseItem[],
  filters: {
    q?: string | null;
    hospitalId?: string | null;
    role?: string | null;
    fromDate?: string | null;
    toDate?: string | null;
  }
): LogbookCaseItem[] {
  const q = (filters.q || "").trim().toLowerCase();
  const hospitalId = (filters.hospitalId || "").trim();
  const role = (filters.role || "").trim();
  const fromDate = (filters.fromDate || "").trim();
  const toDate = (filters.toDate || "").trim();

  return items.filter((item) => {
    if (hospitalId && item.hospitalId !== hospitalId) return false;
    if (role && item.doctorRole !== role) return false;

    const effectiveDate = (item.dateOfAdmission || item.createdAt.slice(0, 10)).slice(
      0,
      10
    );
    if (fromDate && effectiveDate < fromDate) return false;
    if (toDate && effectiveDate > toDate) return false;

    if (q) {
      const hay = [
        item.patientName,
        item.mrnId,
        item.fractureDescription,
        item.hospitalName,
        item.doctorRoleOther,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}

function csvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildLogbookCsv(
  rows: {
    hospitalName: string;
    patientName: string;
    age: number | null;
    mrnId: string | null;
    dateOfAdmission: string | null;
    dateOfFracture: string | null;
    fractureDescription: string | null;
    roleLabel: string;
    readinessLabel: string;
    anestheticClearance: string;
    fundingLabel: string;
    updatedAt: string;
  }[]
): string {
  const header = [
    "Hospital",
    "Patient Name",
    "Age",
    "MRN / ID",
    "Admission Date",
    "Fracture Date",
    "Fracture Description",
    "Surgical Role",
    "Pre-Op Readiness",
    "Anesthesia Clearance",
    "Funding Status",
    "Last Updated",
  ];

  const lines = [
    header.map(csvCell).join(","),
    ...rows.map((r) =>
      [
        r.hospitalName,
        r.patientName,
        r.age,
        r.mrnId,
        r.dateOfAdmission,
        r.dateOfFracture,
        r.fractureDescription,
        r.roleLabel,
        r.readinessLabel,
        r.anestheticClearance,
        r.fundingLabel,
        r.updatedAt.slice(0, 10),
      ]
        .map(csvCell)
        .join(",")
    ),
  ];

  // UTF-8 BOM so Microsoft Excel renders Arabic & Unicode characters properly
  return `\uFEFF${lines.join("\r\n")}`;
}
