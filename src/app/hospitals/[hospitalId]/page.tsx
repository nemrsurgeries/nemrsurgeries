import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { hospitals } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { listHospitalPatients } from "@/lib/patients-query";
import { AppHeader } from "@/components/AppHeader";
import { HospitalWorkspaceClient } from "@/components/HospitalWorkspaceClient";

export default async function HospitalDetailPage(props: {
  params: Promise<{ hospitalId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { hospitalId } = await props.params;
  const access = await verifyHospitalAccess(user, hospitalId);
  if (!access.allowed) redirect("/hospitals");

  const db = getDb();
  const [hospitalRows, initialPatients] = await Promise.all([
    db.select().from(hospitals).where(eq(hospitals.id, hospitalId)).limit(1),
    listHospitalPatients(hospitalId),
  ]);

  const hospital = hospitalRows[0];
  if (!hospital) notFound();

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        user={user}
        currentHospitalName={hospital.name}
        currentRole={access.role ?? undefined}
      />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <HospitalWorkspaceClient
          hospitalId={hospital.id}
          hospitalName={hospital.name}
          hospitalLocation={hospital.location}
          initialPatients={initialPatients}
        />
      </main>
    </div>
  );
}
