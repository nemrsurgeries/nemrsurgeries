import { notFound, redirect } from "next/navigation";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { patients, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { resolveHospital } from "@/lib/slugs";
import { AppHeader } from "@/components/AppHeader";
import { HospitalTrashClient } from "@/components/HospitalTrashClient";

export default async function HospitalTrashPage(props: {
  params: Promise<{ hospitalId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { hospitalId: hospitalParam } = await props.params;
  const hospital = await resolveHospital(hospitalParam);
  if (!hospital) notFound();

  const access = await verifyHospitalAccess(user, hospital.id);
  if (
    !access.allowed ||
    (access.role !== "SUPERVISOR" && access.role !== "SUPER_ADMIN")
  ) {
    redirect(`/hospitals/${hospital.slug || hospital.id}`);
  }

  const db = getDb();
  const rows = await db
    .select({
      id: patients.id,
      patientName: patients.patientName,
      age: patients.age,
      mrnId: patients.mrnId,
      fractureDescription: patients.fractureDescription,
      deletedAt: patients.deletedAt,
      deletedByName: users.fullName,
    })
    .from(patients)
    .leftJoin(users, eq(patients.deletedBy, users.id))
    .where(
      and(eq(patients.hospitalId, hospital.id), isNotNull(patients.deletedAt))
    )
    .orderBy(desc(patients.deletedAt));

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        user={user}
        currentHospitalName={hospital.name}
        currentRole={access.role ?? undefined}
      />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <HospitalTrashClient
          hospitalId={hospital.id}
          hospitalSlug={hospital.slug || hospital.id}
          hospitalName={hospital.name}
          initialDeleted={rows.map((r) => ({
            id: r.id,
            patientName: r.patientName,
            age: r.age,
            mrnId: r.mrnId,
            fractureDescription: r.fractureDescription,
            deletedAt: r.deletedAt ? r.deletedAt.toISOString() : null,
            deletedByName: r.deletedByName ?? "Unknown",
          }))}
        />
      </main>
    </div>
  );
}
