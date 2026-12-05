import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { getDb } from "@/db";
import { patientAttachments } from "@/db/schema";
import {
  isNeonObjectStorageConfigured,
  readLocalObject,
  saveLocalObject,
} from "@/lib/storage";

export async function PUT(request: Request) {
  if (isNeonObjectStorageConfigured()) {
    return NextResponse.json({ error: "Use S3 presigned URL" }, { status: 400 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const key = url.searchParams.get("key");
  if (!key) return NextResponse.json({ error: "Missing key" }, { status: 400 });

  // Verify the key belongs to a hospital the user can access
  const match = key.match(/^hospitals\/([0-9a-f-]+)\//i);
  if (!match) return NextResponse.json({ error: "Invalid key" }, { status: 400 });
  const access = await verifyHospitalAccess(user, match[1]);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const arrayBuffer = await request.arrayBuffer();
  await saveLocalObject(key, Buffer.from(arrayBuffer));
  return NextResponse.json({ ok: true });
}

export async function GET(request: Request) {
  if (isNeonObjectStorageConfigured()) {
    return NextResponse.json({ error: "Use S3 presigned URL" }, { status: 400 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const key = url.searchParams.get("key");
  if (!key) return NextResponse.json({ error: "Missing key" }, { status: 400 });

  const db = getDb();
  const [att] = await db
    .select()
    .from(patientAttachments)
    .where(eq(patientAttachments.fileKey, key))
    .limit(1);

  if (!att) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const access = await verifyHospitalAccess(user, att.hospitalId);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const data = await readLocalObject(key);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": att.mimeType || "application/octet-stream",
        "Content-Disposition": `inline; filename="${encodeURIComponent(att.fileName)}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found on disk" }, { status: 404 });
  }
}
