import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { patients, sessions } from "@/db/schema";
import {
  getCurrentSessionTokenHash,
  getCurrentUser,
  getUserHospitals,
} from "@/lib/auth";
import { parseDeviceLabel } from "@/lib/device";
import { AppHeader } from "@/components/AppHeader";
import { ProfileClient } from "@/components/ProfileClient";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const db = getDb();
  const now = new Date();
  const currentTokenHash = await getCurrentSessionTokenHash();

  const [hospitals, [patientStats], sessionRows] = await Promise.all([
    getUserHospitals(user),
    db
      .select({
        createdCount: sql<number>`count(*) filter (where ${patients.createdBy} = ${user.id})::int`,
        touchedCount: sql<number>`count(*) filter (where ${patients.updatedBy} = ${user.id} or ${patients.createdBy} = ${user.id})::int`,
      })
      .from(patients)
      .where(
        and(
          isNull(patients.deletedAt),
          or(eq(patients.createdBy, user.id), eq(patients.updatedBy, user.id))
        )
      ),
    db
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
      .orderBy(desc(sessions.createdAt)),
  ]);

  const initialSessions = sessionRows.map((row) => {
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

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader user={user} />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <Suspense fallback={null}>
          <ProfileClient
            initialUser={{
              id: user.id,
              username: user.username,
              fullName: user.fullName,
              isSuperAdmin: user.isSuperAdmin,
              title: user.title ?? "",
              subspecialty: user.subspecialty ?? "",
              email: user.email ?? "",
              phone: user.phone ?? "",
              bio: user.bio ?? "",
              defaultDoctorRole: user.defaultDoctorRole ?? "",
              avatarColor: user.avatarColor ?? "sky",
              avatarUrl: user.avatarUrl ?? null,
              createdAt: user.createdAt ? user.createdAt.toISOString() : null,
            }}
            hospitals={hospitals}
            initialSessions={initialSessions}
            stats={{
              patientsCreated: patientStats?.createdCount ?? 0,
              patientsTouched: patientStats?.touchedCount ?? 0,
            }}
          />
        </Suspense>
      </main>
    </div>
  );
}
