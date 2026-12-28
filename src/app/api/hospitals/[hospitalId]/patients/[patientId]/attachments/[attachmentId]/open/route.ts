import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { patientAttachments } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { contentDisposition } from "@/lib/content-disposition";
import { verifyAttachmentAccessToken } from "@/lib/pdf-link";
import { fetchGoogleDriveFileStream } from "@/lib/google-drive";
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

  if (att.storageProvider === "google_drive") {
    if (!att.uploadedBy || att.fileKey.startsWith("pending:")) {
      return NextResponse.json(
        { error: "Google Drive file is not ready" },
        { status: 404 }
      );
    }

    try {
      const rangeHeader = request.headers.get("range");
      const driveRes = await fetchGoogleDriveFileStream(
        att.uploadedBy,
        att.fileKey,
        rangeHeader
      );

      if (!driveRes.ok && driveRes.status !== 206) {
        return NextResponse.json(
          { error: "Unable to load file from Google Drive" },
          { status: driveRes.status === 404 ? 404 : 502 }
        );
      }

      const headers = new Headers();
      headers.set(
        "Content-Type",
        driveRes.headers.get("content-type") || att.mimeType || "application/octet-stream"
      );
      const contentLength = driveRes.headers.get("content-length");
      if (contentLength) headers.set("Content-Length", contentLength);
      const contentRange = driveRes.headers.get("content-range");
      if (contentRange) headers.set("Content-Range", contentRange);
      headers.set("Accept-Ranges", "bytes");
      headers.set(
        "Content-Disposition",
        contentDisposition("inline", att.fileName)
      );
      headers.set("Cache-Control", "private, max-age=300");

      return new Response(driveRes.body, {
        status: driveRes.status,
        headers,
      });
    } catch (err) {
      console.error("Failed to stream Google Drive attachment:", err);
      return NextResponse.json(
        { error: "Google Drive access error (owner may need to reconnect)" },
        { status: 502 }
      );
    }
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
