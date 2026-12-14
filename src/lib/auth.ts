import { cache } from "react";
import { cookies, headers } from "next/headers";
import { and, eq, gt, ne } from "drizzle-orm";
import { getDb } from "@/db";
import {
  hospitalMemberships,
  hospitals,
  sessions,
  users,
  type DoctorCaseRole,
  type HospitalRole,
} from "@/db/schema";
import { generateSessionToken, hashSessionToken } from "./password";
import { isUuid } from "./slugs";

export const SESSION_COOKIE_NAME = "nemr_session";
const SESSION_TTL_DAYS = 14;

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  isSuperAdmin: boolean;
  isActive: boolean;
  title?: string | null;
  subspecialty?: string | null;
  email?: string | null;
  phone?: string | null;
  bio?: string | null;
  defaultDoctorRole?: DoctorCaseRole | null;
  avatarColor?: string | null;
  avatarUrl?: string | null;
  createdAt?: Date;
}

export interface UserHospitalAccess {
  hospitalId: string;
  hospitalSlug: string | null;
  hospitalName: string;
  hospitalCode: string | null;
  hospitalLocation: string | null;
  role: HospitalRole | "SUPER_ADMIN";
}

export async function createSession(userId: string): Promise<void> {
  const db = getDb();
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  let userAgent: string | null = null;
  let ipAddress: string | null = null;
  try {
    const hdrs = await headers();
    userAgent = hdrs.get("user-agent")?.slice(0, 300) ?? null;
    const forwarded = hdrs.get("x-forwarded-for");
    ipAddress =
      (forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip"))?.slice(
        0,
        80
      ) ?? null;
  } catch {
    // Ignore when called outside request context
  }

  await db.insert(sessions).values({
    userId,
    tokenHash,
    userAgent,
    ipAddress,
    lastUsedAt: new Date(),
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function getCurrentSessionTokenHash(): Promise<string | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;
  return hashSessionToken(rawToken);
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    try {
      const db = getDb();
      await db
        .delete(sessions)
        .where(eq(sessions.tokenHash, hashSessionToken(rawToken)));
    } catch {
      // Ignore if DB unavailable during logout
    }
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  const db = getDb();
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

export async function revokeOtherUserSessions(
  userId: string,
  currentTokenHash: string
): Promise<number> {
  const db = getDb();
  const deleted = await db
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, currentTokenHash)))
    .returning({ id: sessions.id });
  return deleted.length;
}

export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const rows = await db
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
      bio: users.bio,
      defaultDoctorRole: users.defaultDoctorRole,
      avatarColor: users.avatarColor,
      avatarUrl: users.avatarUrl,
      createdAt: users.createdAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  const user = rows[0];
  if (!user || !user.isActive) return null;
  return user;
});

export async function getUserHospitals(user: AuthUser): Promise<UserHospitalAccess[]> {
  const db = getDb();

  if (user.isSuperAdmin) {
    const allHospitals = await db
      .select()
      .from(hospitals)
      .where(eq(hospitals.isActive, true));
    return allHospitals.map((h) => ({
      hospitalId: h.id,
      hospitalSlug: h.slug,
      hospitalName: h.name,
      hospitalCode: h.code,
      hospitalLocation: h.location,
      role: "SUPER_ADMIN",
    }));
  }

  const rows = await db
    .select({
      hospitalId: hospitals.id,
      hospitalSlug: hospitals.slug,
      hospitalName: hospitals.name,
      hospitalCode: hospitals.code,
      hospitalLocation: hospitals.location,
      role: hospitalMemberships.role,
    })
    .from(hospitalMemberships)
    .innerJoin(hospitals, eq(hospitalMemberships.hospitalId, hospitals.id))
    .where(
      and(eq(hospitalMemberships.userId, user.id), eq(hospitals.isActive, true))
    );

  return rows;
}

export async function verifyHospitalAccess(
  user: AuthUser,
  hospitalIdOrSlug: string
): Promise<{ allowed: boolean; role: HospitalRole | "SUPER_ADMIN" | null }> {
  const db = getDb();
  const hospitalMatch = isUuid(hospitalIdOrSlug)
    ? eq(hospitals.id, hospitalIdOrSlug)
    : eq(hospitals.slug, hospitalIdOrSlug.toLowerCase());

  if (user.isSuperAdmin) {
    const h = await db
      .select({ id: hospitals.id })
      .from(hospitals)
      .where(and(hospitalMatch, eq(hospitals.isActive, true)))
      .limit(1);
    return { allowed: h.length > 0, role: h.length > 0 ? "SUPER_ADMIN" : null };
  }

  const rows = await db
    .select({ role: hospitalMemberships.role })
    .from(hospitalMemberships)
    .innerJoin(hospitals, eq(hospitalMemberships.hospitalId, hospitals.id))
    .where(
      and(
        eq(hospitalMemberships.userId, user.id),
        hospitalMatch,
        eq(hospitals.isActive, true)
      )
    )
    .limit(1);

  if (rows.length === 0) return { allowed: false, role: null };
  return { allowed: true, role: rows[0].role };
}
