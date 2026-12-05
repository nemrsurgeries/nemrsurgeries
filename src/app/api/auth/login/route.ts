import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import { createSession, getUserHospitals } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const rawInput = parsed.data.username.trim().toLowerCase();
    const superAdminEmail = (
      process.env.SUPER_ADMIN_EMAIL || "nemrsurgeries@gmail.com"
    )
      .trim()
      .toLowerCase();
    const normalizedUsername =
      rawInput === superAdminEmail || rawInput === "nemrsurgeries@gmail.com"
        ? "nemrsurgeries"
        : rawInput;
    const db = getDb();

    const rows = await db
      .select()
      .from(users)
      .where(eq(users.username, normalizedUsername))
      .limit(1);

    const user = rows[0];
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "This account has been deactivated by the administrator." },
        { status: 403 }
      );
    }

    await createSession(user.id);
    const hospitals = await getUserHospitals({
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      isSuperAdmin: user.isSuperAdmin,
      isActive: user.isActive,
    });

    await writeAuditLog({
      actorUserId: user.id,
      entityType: "USER",
      entityId: user.id,
      action: "LOGIN",
    });

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        isSuperAdmin: user.isSuperAdmin,
      },
      hospitals,
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in. Check database connection." },
      { status: 500 }
    );
  }
}
