import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const ALLOWED_DATA_URL_PREFIXES = [
  "data:image/jpeg;base64,",
  "data:image/png;base64,",
  "data:image/webp;base64,",
];

// ~250 KB base64 string cap (256x256 compressed avatars are typically 10–35 KB)
const MAX_AVATAR_DATA_URL_LENGTH = 350_000;

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const avatarUrl = typeof body?.avatarUrl === "string" ? body.avatarUrl.trim() : "";

    if (!avatarUrl) {
      return NextResponse.json({ error: "Image data is required." }, { status: 400 });
    }

    const validPrefix = ALLOWED_DATA_URL_PREFIXES.some((p) =>
      avatarUrl.startsWith(p)
    );
    if (!validPrefix) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, and WebP profile images are supported." },
        { status: 400 }
      );
    }

    if (avatarUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
      return NextResponse.json(
        { error: "Profile image is too large. Please choose a smaller image." },
        { status: 400 }
      );
    }

    const db = getDb();
    await db
      .update(users)
      .set({
        avatarUrl,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await writeAuditLog({
      actorUserId: user.id,
      entityType: "USER",
      entityId: user.id,
      action: "AVATAR_UPDATED",
    });

    return NextResponse.json({ ok: true, avatarUrl });
  } catch (err) {
    console.error("POST /api/profile/avatar error:", err);
    return NextResponse.json(
      { error: "Failed to upload profile photo" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    await db
      .update(users)
      .set({
        avatarUrl: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await writeAuditLog({
      actorUserId: user.id,
      entityType: "USER",
      entityId: user.id,
      action: "AVATAR_REMOVED",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/profile/avatar error:", err);
    return NextResponse.json(
      { error: "Failed to remove profile photo" },
      { status: 500 }
    );
  }
}
