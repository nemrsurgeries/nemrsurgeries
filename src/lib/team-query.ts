import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  hospitalMemberships,
  patients,
  users,
  type DoctorCaseRole,
  type HospitalRole,
} from "@/db/schema";

export interface HospitalTeamMember {
  userId: string;
  username: string;
  fullName: string;
  role: HospitalRole;
  title: string | null;
  subspecialty: string | null;
  email: string | null;
  phone: string | null;
  bio: string | null;
  defaultDoctorRole: DoctorCaseRole | null;
  avatarColor: string | null;
  avatarUrl: string | null;
  casesInHospital: number;
  joinedAt: string;
}

export async function listHospitalTeam(
  hospitalId: string
): Promise<HospitalTeamMember[]> {
  const db = getDb();

  const [memberRows, caseCounts] = await Promise.all([
    db
      .select({
        userId: users.id,
        username: users.username,
        fullName: users.fullName,
        role: hospitalMemberships.role,
        title: users.title,
        subspecialty: users.subspecialty,
        email: users.email,
        phone: users.phone,
        bio: users.bio,
        defaultDoctorRole: users.defaultDoctorRole,
        avatarColor: users.avatarColor,
        avatarUrl: users.avatarUrl,
        joinedAt: hospitalMemberships.createdAt,
      })
      .from(hospitalMemberships)
      .innerJoin(users, eq(hospitalMemberships.userId, users.id))
      .where(
        and(
          eq(hospitalMemberships.hospitalId, hospitalId),
          eq(users.isActive, true)
        )
      )
      .orderBy(asc(users.fullName)),
    db
      .select({
        userId: patients.createdBy,
        count: sql<number>`count(*)::int`,
      })
      .from(patients)
      .where(
        and(eq(patients.hospitalId, hospitalId), isNull(patients.deletedAt))
      )
      .groupBy(patients.createdBy),
  ]);

  const countMap = new Map<string, number>();
  for (const row of caseCounts) {
    if (row.userId) countMap.set(row.userId, row.count);
  }

  return memberRows
    .map((m) => ({
      userId: m.userId,
      username: m.username,
      fullName: m.fullName,
      role: m.role,
      title: m.title,
      subspecialty: m.subspecialty,
      email: m.email,
      phone: m.phone,
      bio: m.bio,
      defaultDoctorRole: m.defaultDoctorRole,
      avatarColor: m.avatarColor,
      avatarUrl: m.avatarUrl,
      casesInHospital: countMap.get(m.userId) ?? 0,
      joinedAt: m.joinedAt.toISOString(),
    }))
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === "SUPERVISOR" ? -1 : 1;
      return a.fullName.localeCompare(b.fullName);
    });
}
