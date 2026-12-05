import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { hospitals, patientAttachments, patients, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { buildPermanentAttachmentPath } from "@/lib/pdf-link";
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

  const { hospitalId, patientId } = await props.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) redirect("/hospitals");

  const db = getDb();
  const [hospitalRows, patientRows, rawAttachments, hdrs] = await Promise.all([
    db.select().from(hospitals).where(eq(hospitals.id, hospitalId)).limit(1),
    db
      .select()
      .from(patients)
      .where(
        and(
          eq(patients.id, patientId),
          eq(patients.hospitalId, hospitalId),
          isNull(patients.deletedAt)
        )
      )
      .limit(1),
    db
      .select()
      .from(patientAttachments)
      .where(
        and(
          eq(patientAttachments.patientId, patientId),
          eq(patientAttachments.hospitalId, hospitalId)
        )
      )
      .orderBy(desc(patientAttachments.createdAt)),
    headers(),
  ]);

  const hospital = hospitalRows[0];
  if (!hospital) notFound();

  const patient = patientRows[0];
  if (!patient) notFound();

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
          hospitalId,
          patientId,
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
      hospitalName={hospital.name}
      hospitalLocation={hospital.location}
      patient={patientData}
      attachments={attachments}
    />
  );
}
