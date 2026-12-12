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

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(100),
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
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
      isSuperAdmin: false,
      isActive: true,
    })
    .returning({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
      isSuperAdmin: users.isSuperAdmin,
      isActive: users.isActive,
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
