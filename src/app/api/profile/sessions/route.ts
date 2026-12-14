import { NextResponse } from "next/server";
import { and, desc, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions } from "@/db/schema";
import {
  getCurrentSessionTokenHash,
  getCurrentUser,
  revokeOtherUserSessions,
} from "@/lib/auth";
import { parseDeviceLabel } from "@/lib/device";
import { isUuid } from "@/lib/slugs";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const currentTokenHash = await getCurrentSessionTokenHash();
    const db = getDb();
    const now = new Date();

    const rows = await db
      .select({
        id: sessions.id,
        tokenHash: sessions.tokenHash,
        userAgent: sessions.userAgent,
        ipAddress: sessions.ipAddress,
        lastUsedAt: sessions.lastUsedAt,
        createdAt: sessions.createdAt,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .where(and(eq(sessions.userId, user.id), gt(sessions.expiresAt, now)))
      .orderBy(desc(sessions.createdAt));

    const items = rows.map((row) => {
      const parsed = parseDeviceLabel(row.userAgent);
      return {
        id: row.id,
        isCurrent: currentTokenHash ? row.tokenHash === currentTokenHash : false,
        deviceLabel: parsed.label,
        deviceType: parsed.deviceType,
        ipAddress: row.ipAddress,
        createdAt: row.createdAt.toISOString(),
        lastUsedAt: row.lastUsedAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
      };
    });

    return NextResponse.json({ sessions: items });
  } catch (err) {
    console.error("GET /api/profile/sessions error:", err);
    return NextResponse.json(
      { error: "Failed to load active sessions" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const scope = url.searchParams.get("scope");
    const sessionId = url.searchParams.get("sessionId");
    const currentTokenHash = await getCurrentSessionTokenHash();

    if (scope === "others") {
      if (!currentTokenHash) {
        return NextResponse.json({ error: "No active session" }, { status: 400 });
      }
      const count = await revokeOtherUserSessions(user.id, currentTokenHash);
      await writeAuditLog({
        actorUserId: user.id,
        entityType: "USER",
        entityId: user.id,
        action: "OTHER_SESSIONS_REVOKED",
        details: { count },
      });
      return NextResponse.json({ ok: true, revokedCount: count });
    }

    if (!sessionId || !isUuid(sessionId)) {
      return NextResponse.json(
        { error: "Valid sessionId or scope=others is required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [target] = await db
      .select({ id: sessions.id, tokenHash: sessions.tokenHash })
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, user.id)))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    if (currentTokenHash && target.tokenHash === currentTokenHash) {
      return NextResponse.json(
        { error: "Use Sign out to end your current session." },
        { status: 400 }
      );
    }

    await db
      .delete(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, user.id)));

    await writeAuditLog({
      actorUserId: user.id,
      entityType: "USER",
      entityId: user.id,
      action: "SESSION_REVOKED",
      details: { sessionId },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/profile/sessions error:", err);
    return NextResponse.json(
      { error: "Failed to revoke session" },
      { status: 500 }
    );
  }
}
