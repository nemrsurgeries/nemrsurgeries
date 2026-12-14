import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser, revokeAllUserSessions } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { writeAuditLog } from "@/lib/audit";

const ALLOWED_AVATAR_PREFIXES = [
  "data:image/jpeg;base64,",
  "data:image/png;base64,",
  "data:image/webp;base64,",
];

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  password: z.string().min(6).max(128).optional(),
  isActive: z.boolean().optional(),
  title: z.string().trim().max(80).optional().nullable(),
  subspecialty: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().max(160).optional().nullable(),
  defaultDoctorRole: z
    .enum([
      "MAIN_SURGEON",
      "FIRST_ASSISTANT",
      "SECOND_ASSISTANT",
      "RESIDENT",
      "CONSULTANT",
      "OTHER",
    ])
    .optional()
    .nullable(),
  avatarUrl: z
    .string()
    .max(350_000, "Profile photo is too large")
    .refine(
      (val) => !val || ALLOWED_AVATAR_PREFIXES.some((p) => val.startsWith(p)),
      { message: "Only JPEG, PNG, and WebP profile photos are supported" }
    )
    .optional()
    .nullable(),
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
  if (parsed.data.title !== undefined) updates.title = parsed.data.title || null;
  if (parsed.data.subspecialty !== undefined)
    updates.subspecialty = parsed.data.subspecialty || null;
  if (parsed.data.phone !== undefined) updates.phone = parsed.data.phone || null;
  if (parsed.data.email !== undefined) updates.email = parsed.data.email || null;
  if (parsed.data.defaultDoctorRole !== undefined)
    updates.defaultDoctorRole = parsed.data.defaultDoctorRole || null;
  if (parsed.data.avatarUrl !== undefined)
    updates.avatarUrl = parsed.data.avatarUrl || null;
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
      title: users.title,
      subspecialty: users.subspecialty,
      phone: users.phone,
      email: users.email,
      defaultDoctorRole: users.defaultDoctorRole,
      avatarColor: users.avatarColor,
      avatarUrl: users.avatarUrl,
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
