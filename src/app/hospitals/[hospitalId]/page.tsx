import { notFound, redirect } from "next/navigation";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { listHospitalPatients } from "@/lib/patients-query";
import { resolveHospital } from "@/lib/slugs";
import { AppHeader } from "@/components/AppHeader";
import { HospitalWorkspaceClient } from "@/components/HospitalWorkspaceClient";

export default async function HospitalDetailPage(props: {
  params: Promise<{ hospitalId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { hospitalId: hospitalParam } = await props.params;
  const hospital = await resolveHospital(hospitalParam);
  if (!hospital) notFound();

  const access = await verifyHospitalAccess(user, hospital.id);
  if (!access.allowed) redirect("/hospitals");

  const initialPatients = await listHospitalPatients(hospital.id);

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
          hospitalSlug={hospital.slug || hospital.id}
          hospitalName={hospital.name}
          hospitalLocation={hospital.location}
          canManageTrash={
            access.role === "SUPERVISOR" || access.role === "SUPER_ADMIN"
          }
          initialPatients={initialPatients}
        />
      </main>
    </div>
  );
}
