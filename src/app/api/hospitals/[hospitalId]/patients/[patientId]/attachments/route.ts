import { NextResponse } from "next/server";
import crypto from "crypto";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { hospitals, patientAttachments, patients } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import {
  createGoogleDriveResumableUpload,
  deleteGoogleDriveFile,
  hasConnectedGoogleDrive,
} from "@/lib/google-drive";
import { createUploadInstruction, deleteStoredObject } from "@/lib/storage";
import { buildAttachmentOpenPath } from "@/lib/pdf-link";
import { writeAuditLog } from "@/lib/audit";

const createAttachmentSchema = z.object({
  category: z.enum([
    "LAB",
    "PRE_XRAY",
    "POST_XRAY",
    "FOLLOWUP_XRAY",
    "CT_VIDEO",
    "ECG",
    "ECHO",
    "FUNDING",
  ]),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().min(1).max(250 * 1024 * 1024), // up to 250MB for CT videos
});

export async function POST(
  request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hospitalId, patientId } = await context.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();
  const [patient] = await db
    .select({
      id: patients.id,
      patientName: patients.patientName,
      mrnId: patients.mrnId,
      hospitalName: hospitals.name,
    })
    .from(patients)
    .innerJoin(hospitals, eq(patients.hospitalId, hospitals.id))
    .where(
      and(
        eq(patients.id, patientId),
        eq(patients.hospitalId, hospitalId),
        isNull(patients.deletedAt)
      )
    )
    .limit(1);

  if (!patient) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = createAttachmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid file metadata" },
      { status: 400 }
    );
  }

  const safeName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  let fileKey = `hospitals/${hospitalId}/patients/${patientId}/${parsed.data.category}/${crypto.randomUUID()}-${safeName}`;
  let uploadInstruction: Awaited<ReturnType<typeof createUploadInstruction>> | null =
    null;

  // Prefer the current user's Google Drive when connected; fall back to cloud pool otherwise
  if (await hasConnectedGoogleDrive(user.id)) {
    try {
      const origin =
        request.headers.get("origin") || new URL(request.url).origin;
      const driveSession = await createGoogleDriveResumableUpload({
        userId: user.id,
        hospitalName: patient.hospitalName,
        patientName: patient.patientName,
        mrnId: patient.mrnId,
        category: parsed.data.category,
        fileName: parsed.data.fileName,
        mimeType: parsed.data.mimeType,
        origin,
      });
      fileKey = `pending:${crypto.randomUUID()}`;
      uploadInstruction = {
        provider: "google_drive",
        uploadType: "google_drive_resumable",
        uploadUrl: driveSession.uploadUrl,
      };
    } catch (err) {
      console.error(
        "Google Drive upload init failed, falling back to storage pool:",
        err
      );
    }
  }

  if (!uploadInstruction) {
    uploadInstruction = await createUploadInstruction({
      key: fileKey,
      contentType: parsed.data.mimeType,
      sizeBytes: parsed.data.sizeBytes,
    });
  }

  const [attachment] = await db
    .insert(patientAttachments)
    .values({
      patientId,
      hospitalId,
      category: parsed.data.category,
      storageProvider: uploadInstruction.provider,
      fileKey,
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      sizeBytes: parsed.data.sizeBytes,
      uploadedBy: user.id,
    })
    .returning();

  const viewUrl = buildAttachmentOpenPath({
    hospitalId,
    patientId,
    attachmentId: attachment.id,
  });

  await writeAuditLog({
    actorUserId: user.id,
    hospitalId,
    entityType: "ATTACHMENT",
    entityId: attachment.id,
    action: "UPLOAD_ATTACHMENT",
    details: {
      patientId,
      category: attachment.category,
      storageProvider: attachment.storageProvider,
      fileName: attachment.fileName,
    },
  });

  return NextResponse.json(
    {
      attachment: { ...attachment, url: viewUrl },
      uploadUrl: uploadInstruction.uploadUrl,
      uploadType: uploadInstruction.uploadType,
      formFields:
        uploadInstruction.uploadType === "cloudinary_form"
          ? uploadInstruction.formFields
          : undefined,
      provider: uploadInstruction.provider,
    },
    { status: 201 }
  );
}

const finalizeDriveAttachmentSchema = z.object({
  attachmentId: z.string().uuid(),
  driveFileId: z.string().trim().min(1).max(255),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hospitalId, patientId } = await context.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = finalizeDriveAttachmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid Drive file reference" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [updated] = await db
    .update(patientAttachments)
    .set({ fileKey: parsed.data.driveFileId })
    .where(
      and(
        eq(patientAttachments.id, parsed.data.attachmentId),
        eq(patientAttachments.patientId, patientId),
        eq(patientAttachments.hospitalId, hospitalId),
        eq(patientAttachments.storageProvider, "google_drive"),
        eq(patientAttachments.uploadedBy, user.id)
      )
    )
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, attachment: updated });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hospitalId, patientId } = await context.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const attachmentId = url.searchParams.get("attachmentId");
  if (!attachmentId) {
    return NextResponse.json({ error: "attachmentId is required" }, { status: 400 });
  }

  const db = getDb();
  const [deleted] = await db
    .delete(patientAttachments)
    .where(
      and(
        eq(patientAttachments.id, attachmentId),
        eq(patientAttachments.patientId, patientId),
        eq(patientAttachments.hospitalId, hospitalId)
      )
    )
    .returning();

  if (!deleted) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  try {
    if (deleted.storageProvider === "google_drive") {
      if (deleted.uploadedBy && !deleted.fileKey.startsWith("pending:")) {
        await deleteGoogleDriveFile(deleted.uploadedBy, deleted.fileKey);
      }
    } else {
      await deleteStoredObject(
        deleted.fileKey,
        deleted.storageProvider,
        deleted.mimeType
      );
    }
  } catch (err) {
    console.error("Failed to delete object from storage:", err);
  }

  await writeAuditLog({
    actorUserId: user.id,
    hospitalId,
    entityType: "ATTACHMENT",
    entityId: deleted.id,
    action: "DELETE_ATTACHMENT",
    details: {
      patientId,
      category: deleted.category,
      fileName: deleted.fileName,
    },
  });

  return NextResponse.json({ ok: true });
}
