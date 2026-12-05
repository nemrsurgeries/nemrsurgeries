import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser, revokeAllUserSessions } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { writeAuditLog } from "@/lib/audit";

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  password: z.string().min(6).max(128).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const admin = await getCurrentUser();
  if (!admin || !admin.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { userId } = await context.params;
  const body = await request.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [target] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (target.isSuperAdmin && parsed.data.isActive === false) {
    return NextResponse.json(
      { error: "Cannot deactivate the Super Admin account." },
      { status: 400 }
    );
  }

  const updates: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (parsed.data.fullName !== undefined) updates.fullName = parsed.data.fullName;
  if (parsed.data.isActive !== undefined) updates.isActive = parsed.data.isActive;
  if (parsed.data.password !== undefined) {
    updates.passwordHash = hashPassword(parsed.data.password);
  }

  const [updated] = await db
    .update(users)
    .set(updates)
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
      isSuperAdmin: users.isSuperAdmin,
      isActive: users.isActive,
    });

  // Instantly revoke active sessions if deactivated or password reset (except self)
  if (
    (parsed.data.isActive === false || parsed.data.password !== undefined) &&
    userId !== admin.id
  ) {
    await revokeAllUserSessions(userId);
  }

  await writeAuditLog({
    actorUserId: admin.id,
    entityType: "USER",
    entityId: userId,
    action: "UPDATE_USER",
    details: {
      fullNameChanged: parsed.data.fullName !== undefined,
      passwordReset: parsed.data.password !== undefined,
      isActive: parsed.data.isActive,
    },
  });

  return NextResponse.json({ user: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const admin = await getCurrentUser();
  if (!admin || !admin.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { userId } = await context.params;
  const db = getDb();
  const [target] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (target.isSuperAdmin) {
    return NextResponse.json(
      { error: "Cannot delete the Super Admin account." },
      { status: 400 }
    );
  }

  await db.delete(users).where(eq(users.id, userId));

  await writeAuditLog({
    actorUserId: admin.id,
    entityType: "USER",
    entityId: userId,
    action: "DELETE_USER",
    details: { username: target.username },
  });

  return NextResponse.json({ ok: true });
}
