import { notFound, redirect } from "next/navigation";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { resolveHospital } from "@/lib/slugs";
import { listHospitalTeam } from "@/lib/team-query";
import { AppHeader } from "@/components/AppHeader";
import { HospitalTeamClient } from "@/components/HospitalTeamClient";

export default async function HospitalTeamPage(props: {
  params: Promise<{ hospitalId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { hospitalId: hospitalParam } = await props.params;
  const hospital = await resolveHospital(hospitalParam);
  if (!hospital) notFound();

  const access = await verifyHospitalAccess(user, hospital.id);
  if (!access.allowed) redirect("/hospitals");

  const members = await listHospitalTeam(hospital.id);

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        user={user}
        currentHospitalName={hospital.name}
        currentRole={access.role ?? undefined}
      />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <HospitalTeamClient
          hospitalName={hospital.name}
          hospitalSlug={hospital.slug || hospital.id}
          currentUserId={user.id}
          currentUserNeedsProfile={!user.title || !user.phone}
          members={members}
        />
      </main>
    </div>
  );
}
