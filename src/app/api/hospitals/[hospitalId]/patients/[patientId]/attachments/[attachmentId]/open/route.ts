import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { patientAttachments } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { verifyAttachmentAccessToken } from "@/lib/pdf-link";
import { createPresignedDownloadUrl } from "@/lib/storage";

export async function GET(
  request: Request,
  context: {
    params: Promise<{
      hospitalId: string;
      patientId: string;
      attachmentId: string;
    }>;
  }
) {
  const { hospitalId, patientId, attachmentId } = await context.params;
  const url = new URL(request.url);
  const sig = url.searchParams.get("sig");

  // Allow access if either (a) valid signed PDF link token OR (b) authenticated hospital user
  const hasValidSig = verifyAttachmentAccessToken(
    { hospitalId, patientId, attachmentId },
    sig
  );

  if (!hasValidSig) {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const access = await verifyHospitalAccess(user, hospitalId);
    if (!access.allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const db = getDb();
  const [att] = await db
    .select()
    .from(patientAttachments)
    .where(
      and(
        eq(patientAttachments.id, attachmentId),
        eq(patientAttachments.patientId, patientId),
        eq(patientAttachments.hospitalId, hospitalId)
      )
    )
    .limit(1);

  if (!att) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  const freshUrl = await createPresignedDownloadUrl(
    att.fileKey,
    att.storageProvider,
    att.mimeType
  );

  const targetUrl = freshUrl.startsWith("/")
    ? new URL(freshUrl, url.origin).toString()
    : freshUrl;

  const response = NextResponse.redirect(targetUrl, { status: 302 });
  // Presigned URLs live at least 15 minutes; let the browser reuse this
  // redirect for 5 so thumbnails don't re-hit the server on every render.
  response.headers.set("Cache-Control", "private, max-age=300");
  return response;
}
