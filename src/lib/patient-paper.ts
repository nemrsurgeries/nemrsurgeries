import { cache } from "react";
import { headers } from "next/headers";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { patientAttachments, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import {
  buildAttachmentOpenPath,
  buildPermanentAttachmentPath,
} from "@/lib/pdf-link";
import { resolveHospital, resolvePatient } from "@/lib/slugs";
import { normalizeLabResults } from "@/lib/labs";
import type { PatientFormData } from "@/components/PatientFormClient";
import type { PaperAttachmentItem } from "@/components/PatientPaperPdfView";

/**
 * Loads everything the paper form shows, after checking that the signed-in
 * user may see it. Shared by the print page and the PDF download so the two
 * can't drift apart. Cached per request (page + its metadata).
 */
export const loadPatientPaper = cache(async function loadPatientPaper(
  hospitalParam: string,
  patientParam: string
) {
  const user = await getCurrentUser();
  if (!user) return { error: "unauthorized" as const };

  const hospital = await resolveHospital(hospitalParam);
  if (!hospital) return { error: "not_found" as const };

  const access = await verifyHospitalAccess(user, hospital.id);
  if (!access.allowed) return { error: "forbidden" as const };

  const patient = await resolvePatient(hospital.id, patientParam);
  if (!patient) return { error: "not_found" as const };

  const db = getDb();
  const [rawAttachments, hdrs] = await Promise.all([
    db
      .select()
      .from(patientAttachments)
      .where(
        and(
          eq(patientAttachments.patientId, patient.id),
          eq(patientAttachments.hospitalId, hospital.id)
        )
      )
      .orderBy(desc(patientAttachments.createdAt)),
    headers(),
  ]);

  // Build absolute origin so exported PDF links work outside the browser (WhatsApp, Adobe Reader, iOS/Android)
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const isLocalHost =
    !host || host.includes("localhost") || host.startsWith("127.");
  const proto = hdrs.get("x-forwarded-proto") || "https";
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    (isLocalHost ? "https://nemrsurgeries.vercel.app" : `${proto}://${host}`);

  const userIds = Array.from(
    new Set(
      [patient.createdBy, patient.updatedBy].filter((id): id is string =>
        Boolean(id)
      )
    )
  );

  const userRows =
    userIds.length > 0
      ? await db
          .select({ id: users.id, fullName: users.fullName })
          .from(users)
          .where(inArray(users.id, userIds))
      : [];

  const attachments = rawAttachments.map((att): PaperAttachmentItem => {
    const ids = {
      hospitalId: hospital.id,
      patientId: patient.id,
      attachmentId: att.id,
    };
    return {
      id: att.id,
      category: att.category,
      fileName: att.fileName,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
      // The /open route serves every storage provider, Google Drive included.
      previewUrl: buildAttachmentOpenPath(ids),
      permanentUrl: `${origin}${buildPermanentAttachmentPath(ids)}`,
    };
  });

  const userNameMap = new Map(userRows.map((u) => [u.id, u.fullName]));

  const patientData: PatientFormData = {
    id: patient.id,
    patientName: patient.patientName,
    age: patient.age !== null ? String(patient.age) : "",
    phoneNo: patient.phoneNo ?? "",
    limbDominance: patient.limbDominance ?? "",
    dateOfAdmission: patient.dateOfAdmission ?? "",
    mrnId: patient.mrnId ?? "",
    doctorRole: patient.doctorRole ?? "",
    doctorRoleOther: patient.doctorRoleOther ?? "",
    fractureDescription: patient.fractureDescription ?? "",
    dateOfFracture: patient.dateOfFracture ?? "",
    relevantMedicalHistory: patient.relevantMedicalHistory ?? "",
    pastSurgicalHistory: patient.pastSurgicalHistory ?? "",
    rtaFastScanPerformed: patient.rtaFastScanPerformed,
    rtaSurgicallyFree: patient.rtaSurgicallyFree,
    diabetesStatus: patient.diabetesStatus ?? "",
    hba1c: patient.hba1c ?? "",
    preReductionXrayReviewed: patient.preReductionXrayReviewed,
    postReductionXrayReviewed: patient.postReductionXrayReviewed,
    followupXrayReviewed: patient.followupXrayReviewed,
    ctScanEvaluated: patient.ctScanEvaluated,
    virologyChecked: patient.virologyChecked,
    virologyOptions: patient.virologyOptions ?? [],
    virologyOther: patient.virologyOther ?? "",
    labResults: normalizeLabResults(patient.labResults),
    ecgStatus: patient.ecgStatus,
    echoPerformed: patient.echoPerformed,
    anestheticClearance: patient.anestheticClearance ?? "",
    anesthetistName: patient.anesthetistName ?? "",
    fundingStatus: patient.fundingStatus ?? "",
    caseStatus: patient.caseStatus ?? "PRE_OP",
    scheduledSurgeryDate: patient.scheduledSurgeryDate ?? "",
    caseSummary: patient.caseSummary ?? "",
    createdByName: patient.createdBy
      ? userNameMap.get(patient.createdBy) ?? "Unknown"
      : "Unknown",
    updatedByName: patient.updatedBy
      ? userNameMap.get(patient.updatedBy) ?? "Unknown"
      : "Unknown",
    updatedAt: patient.updatedAt.toISOString(),
  };

  return {
    error: null,
    user: { id: user.id, fullName: user.fullName },
    origin,
    hospital,
    patientSlug: patient.slug || patient.id,
    patient: patientData,
    attachments,
    rawAttachments,
  };
});
