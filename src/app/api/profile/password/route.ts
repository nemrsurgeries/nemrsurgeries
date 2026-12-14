import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  getCurrentSessionTokenHash,
  getCurrentUser,
  revokeOtherUserSessions,
} from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { changePasswordSchema } from "@/lib/validators";
import { writeAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid password input" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [record] = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    if (!record || !verifyPassword(parsed.data.currentPassword, record.passwordHash)) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const newHash = hashPassword(parsed.data.newPassword);
    await db
      .update(users)
      .set({
        passwordHash: newHash,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    let revokedOthers = 0;
    if (parsed.data.signOutOtherDevices) {
      const currentTokenHash = await getCurrentSessionTokenHash();
      if (currentTokenHash) {
        revokedOthers = await revokeOtherUserSessions(user.id, currentTokenHash);
      }
    }

    await writeAuditLog({
      actorUserId: user.id,
      entityType: "USER",
      entityId: user.id,
      action: "PASSWORD_CHANGED",
      details: { revokedOtherSessions: revokedOthers },
    });

    return NextResponse.json({ ok: true, revokedOtherSessions: revokedOthers });
  } catch (err) {
    console.error("POST /api/profile/password error:", err);
    return NextResponse.json(
      { error: "Failed to change password" },
      { status: 500 }
    );
  }
}
