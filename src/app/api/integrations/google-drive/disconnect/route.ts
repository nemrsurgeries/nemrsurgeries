import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userGoogleDriveAccounts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  decryptToken,
  getUserGoogleDriveAccount,
  revokeGoogleToken,
} from "@/lib/google-drive";

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const account = await getUserGoogleDriveAccount(user.id);
  if (!account) {
    return NextResponse.json({ ok: true });
  }

  try {
    const refreshToken = decryptToken(account.encryptedRefreshToken);
    await revokeGoogleToken(refreshToken);
  } catch {
    // Ignore revoke errors
  }

  const db = getDb();
  await db
    .delete(userGoogleDriveAccounts)
    .where(eq(userGoogleDriveAccounts.userId, user.id));

  await writeAuditLog({
    actorUserId: user.id,
    entityType: "INTEGRATION",
    entityId: user.id,
    action: "DISCONNECT_GOOGLE_DRIVE",
    details: { googleEmail: account.googleEmail },
  });

  return NextResponse.json({ ok: true });
}
