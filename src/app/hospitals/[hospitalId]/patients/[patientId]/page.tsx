import { notFound, redirect } from "next/navigation";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, patientAttachments, patientNotes, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { normalizeLabResults } from "@/lib/labs";
import { buildAttachmentOpenPath } from "@/lib/pdf-link";
import { resolveHospital, resolvePatient } from "@/lib/slugs";
import { AppHeader } from "@/components/AppHeader";
import {
  PatientFormClient,
  type PatientFormData,
} from "@/components/PatientFormClient";
import { PatientCollaborationPanel } from "@/components/PatientCollaborationPanel";

export default async function PatientDetailPage(props: {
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
  const [rawAttachments, rawNotes, rawActivity] = await Promise.all([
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
    db
      .select({
        id: patientNotes.id,
        content: patientNotes.content,
        createdAt: patientNotes.createdAt,
        authorUserId: patientNotes.authorUserId,
        authorName: users.fullName,
        authorUsername: users.username,
        authorTitle: users.title,
        authorAvatarColor: users.avatarColor,
        authorAvatarUrl: users.avatarUrl,
      })
      .from(patientNotes)
      .leftJoin(users, eq(patientNotes.authorUserId, users.id))
      .where(
        and(
          eq(patientNotes.patientId, patient.id),
          eq(patientNotes.hospitalId, hospital.id)
        )
      )
      .orderBy(desc(patientNotes.createdAt)),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        details: auditLogs.details,
        createdAt: auditLogs.createdAt,
        actorName: users.fullName,
        actorTitle: users.title,
        actorAvatarColor: users.avatarColor,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorUserId, users.id))
      .where(
        and(eq(auditLogs.hospitalId, hospital.id), eq(auditLogs.entityId, patient.id))
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(50),
  ]);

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

  const attachments = rawAttachments.map((att) => ({
    id: att.id,
    category: att.category,
    storageProvider: att.storageProvider,
    fileName: att.fileName,
    mimeType: att.mimeType,
    sizeBytes: att.sizeBytes,
    url: buildAttachmentOpenPath({
      hospitalId: hospital.id,
      patientId: patient.id,
      attachmentId: att.id,
    }),
  }));

  const userNameMap = new Map(userRows.map((u) => [u.id, u.fullName]));
  const creatorName = patient.createdBy
    ? userNameMap.get(patient.createdBy) ?? "Unknown"
    : "Unknown";
  const updaterName = patient.updatedBy
    ? userNameMap.get(patient.updatedBy) ?? "Unknown"
    : "Unknown";

  const initialData: PatientFormData = {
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
    createdByName: creatorName,
    updatedByName: updaterName,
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
          hospitalSlug={hospital.slug || hospital.id}
          patientSlug={patient.slug || patient.id}
          hospitalName={hospital.name}
          initialData={initialData}
          initialAttachments={attachments}
        />

        <PatientCollaborationPanel
          hospitalId={hospital.id}
          patientId={patient.id}
          currentUserId={user.id}
          canModerateNotes={
            access.role === "SUPERVISOR" || access.role === "SUPER_ADMIN"
          }
          initialNotes={rawNotes.map((n) => ({
            id: n.id,
            content: n.content,
            createdAt: n.createdAt.toISOString(),
            authorUserId: n.authorUserId,
            authorName: n.authorName ?? "Unknown",
            authorUsername: n.authorUsername ?? "",
            authorTitle: n.authorTitle ?? null,
            authorAvatarColor: n.authorAvatarColor ?? null,
            authorAvatarUrl: n.authorAvatarUrl ?? null,
          }))}
          initialActivity={rawActivity.map((a) => ({
            id: a.id,
            action: a.action,
            entityType: a.entityType,
            details: a.details ?? {},
            createdAt: a.createdAt.toISOString(),
            actorName: a.actorName ?? "System",
            actorTitle: a.actorTitle ?? null,
            actorAvatarColor: a.actorAvatarColor ?? null,
          }))}
        />
      </main>
    </div>
  );
}
