import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { patientAttachments, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { buildPermanentAttachmentPath } from "@/lib/pdf-link";
import { resolveHospital, resolvePatient } from "@/lib/slugs";
import { createPresignedDownloadUrl } from "@/lib/storage";
import type { PatientFormData } from "@/components/PatientFormClient";
import {
  PatientPaperPdfView,
  type PaperAttachmentItem,
} from "@/components/PatientPaperPdfView";

export default async function PatientPaperPdfPage(props: {
  params: Promise<{ hospitalId: string; patientId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { hospitalId: hospitalParam, patientId: patientParam } = await props.params;
  const hospital = await resolveHospital(hospitalParam);
  if (!hospital) notFound();

  const access = await verifyHospitalAccess(user, hospital.id);
  if (!access.allowed) redirect("/hospitals");

  const patient = await resolvePatient(hospital.id, patientParam);
  if (!patient) notFound();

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

  const [userRows, attachments] = await Promise.all([
    userIds.length > 0
      ? db
          .select({ id: users.id, fullName: users.fullName })
          .from(users)
          .where(inArray(users.id, userIds))
      : Promise.resolve([]),
    Promise.all(
      rawAttachments.map(async (att): Promise<PaperAttachmentItem> => {
        const previewUrl = await createPresignedDownloadUrl(
          att.fileKey,
          att.storageProvider,
          att.mimeType
        );
        const permanentPath = buildPermanentAttachmentPath({
          hospitalId: hospital.id,
          patientId: patient.id,
          attachmentId: att.id,
        });
        return {
          id: att.id,
          category: att.category,
          fileName: att.fileName,
          mimeType: att.mimeType,
          sizeBytes: att.sizeBytes,
          previewUrl,
          permanentUrl: `${origin}${permanentPath}`,
        };
      })
    ),
  ]);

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
    ecgStatus: patient.ecgStatus,
    echoPerformed: patient.echoPerformed,
    anestheticClearance: patient.anestheticClearance ?? "",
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

  return (
    <PatientPaperPdfView
      hospitalId={hospital.id}
      hospitalSlug={hospital.slug || hospital.id}
      patientSlug={patient.slug || patient.id}
      hospitalName={hospital.name}
      hospitalLocation={hospital.location}
      patient={patientData}
      attachments={attachments}
    />
  );
}
