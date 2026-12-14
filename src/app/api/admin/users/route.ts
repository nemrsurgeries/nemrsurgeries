import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  hospitalMemberships,
  hospitals,
  userGoogleDriveAccounts,
  users,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { writeAuditLog } from "@/lib/audit";

const ALLOWED_AVATAR_PREFIXES = [
  "data:image/jpeg;base64,",
  "data:image/png;base64,",
  "data:image/webp;base64,",
];

const avatarUrlSchema = z
  .string()
  .max(350_000, "Profile photo is too large")
  .refine(
    (val) => !val || ALLOWED_AVATAR_PREFIXES.some((p) => val.startsWith(p)),
    { message: "Only JPEG, PNG, and WebP profile photos are supported" }
  )
  .optional()
  .nullable();

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(100),
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  title: z.string().trim().max(80).optional().nullable(),
  subspecialty: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().max(160).optional().nullable(),
  avatarUrl: avatarUrlSchema,
  assignments: z
    .array(
      z.object({
        hospitalId: z.string().uuid(),
        role: z.enum(["SUPERVISOR", "DOCTOR"]),
      })
    )
    .optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();
  const allUsers = await db
    .select({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
      isSuperAdmin: users.isSuperAdmin,
      isActive: users.isActive,
      title: users.title,
      subspecialty: users.subspecialty,
      email: users.email,
      phone: users.phone,
      defaultDoctorRole: users.defaultDoctorRole,
      avatarColor: users.avatarColor,
      avatarUrl: users.avatarUrl,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));

  const allMemberships = await db
    .select({
      id: hospitalMemberships.id,
      userId: hospitalMemberships.userId,
      hospitalId: hospitalMemberships.hospitalId,
      hospitalName: hospitals.name,
      role: hospitalMemberships.role,
    })
    .from(hospitalMemberships)
    .innerJoin(hospitals, eq(hospitalMemberships.hospitalId, hospitals.id));

  const membershipByUser = new Map<string, typeof allMemberships>();
  for (const m of allMemberships) {
    const list = membershipByUser.get(m.userId) ?? [];
    list.push(m);
    membershipByUser.set(m.userId, list);
  }

  const driveAccounts = await db
    .select({
      userId: userGoogleDriveAccounts.userId,
      googleEmail: userGoogleDriveAccounts.googleEmail,
    })
    .from(userGoogleDriveAccounts);

  const driveByUser = new Map(
    driveAccounts.map((d) => [d.userId, d.googleEmail])
  );

  return NextResponse.json({
    users: allUsers.map((u) => ({
      ...u,
      memberships: membershipByUser.get(u.id) ?? [],
      googleDriveEmail: driveByUser.get(u.id) ?? null,
    })),
  });
}

export async function POST(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || !admin.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const normalizedUsername = parsed.data.username.trim().toLowerCase();
  const db = getDb();

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, normalizedUsername))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json(
      { error: "That username is already in use." },
      { status: 409 }
    );
  }

  const [created] = await db
    .insert(users)
    .values({
      username: normalizedUsername,
      fullName: parsed.data.fullName,
      passwordHash: hashPassword(parsed.data.password),
      title: parsed.data.title || null,
      subspecialty: parsed.data.subspecialty || null,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      avatarUrl: parsed.data.avatarUrl || null,
      isSuperAdmin: false,
      isActive: true,
    })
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
      avatarUrl: users.avatarUrl,
      createdAt: users.createdAt,
    });

  if (parsed.data.assignments && parsed.data.assignments.length > 0) {
    await db
      .insert(hospitalMemberships)
      .values(
        parsed.data.assignments.map((a) => ({
          hospitalId: a.hospitalId,
          userId: created.id,
          role: a.role,
          assignedBy: admin.id,
        }))
      )
      .onConflictDoNothing();
  }

  await writeAuditLog({
    actorUserId: admin.id,
    entityType: "USER",
    entityId: created.id,
    action: "CREATE_USER",
    details: {
      username: created.username,
      assignments: parsed.data.assignments ?? [],
    },
  });

  return NextResponse.json({ user: created }, { status: 201 });
}
