import { notFound, redirect } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { hospitals, patientAttachments, patients, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { createPresignedDownloadUrl } from "@/lib/storage";
import { AppHeader } from "@/components/AppHeader";
import {
  PatientFormClient,
  type PatientFormData,
} from "@/components/PatientFormClient";

export default async function PatientDetailPage(props: {
  params: Promise<{ hospitalId: string; patientId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { hospitalId, patientId } = await props.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) redirect("/hospitals");

  const db = getDb();
  const [hospital] = await db
    .select()
    .from(hospitals)
    .where(eq(hospitals.id, hospitalId))
    .limit(1);
  if (!hospital) notFound();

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
  if (!patient) notFound();

  const [creator] = patient.createdBy
    ? await db
        .select({ fullName: users.fullName })
        .from(users)
        .where(eq(users.id, patient.createdBy))
        .limit(1)
    : [];

  const [updater] = patient.updatedBy
    ? await db
        .select({ fullName: users.fullName })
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

  const attachments = await Promise.all(
    rawAttachments.map(async (att) => ({
      id: att.id,
      category: att.category,
      fileName: att.fileName,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
      url: await createPresignedDownloadUrl(
        att.fileKey,
        att.storageProvider,
        att.mimeType
      ),
    }))
  );

  const initialData: PatientFormData = {
    id: patient.id,
    patientName: patient.patientName,
    age: patient.age !== null ? String(patient.age) : "",
    phoneNo: patient.phoneNo ?? "",
    limbDominance: patient.limbDominance ?? "",
    dateOfAdmission: patient.dateOfAdmission ?? "",
    mrnId: patient.mrnId ?? "",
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
    createdByName: creator?.fullName ?? "Unknown",
    updatedByName: updater?.fullName ?? "Unknown",
    updatedAt: patient.updatedAt.toISOString(),
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        user={user}
        currentHospitalName={hospital.name}
        currentRole={access.role ?? undefined}
      />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <PatientFormClient
          hospitalId={hospital.id}
          hospitalName={hospital.name}
          initialData={initialData}
          initialAttachments={attachments}
        />
      </main>
    </div>
  );
}
