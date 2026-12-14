import { redirect } from "next/navigation";
import { getCurrentUser, getUserHospitals } from "@/lib/auth";
import { listUserLogbookCases } from "@/lib/logbook-query";
import { AppHeader } from "@/components/AppHeader";
import { MyCasesClient } from "@/components/MyCasesClient";

export default async function MyCasesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [cases, hospitals] = await Promise.all([
    listUserLogbookCases(user.id),
    getUserHospitals(user),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader user={user} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <MyCasesClient
          initialCases={cases}
          hospitals={hospitals.map((h) => ({
            id: h.hospitalId,
            name: h.hospitalName,
            slug: h.hospitalSlug,
          }))}
          userFullName={user.fullName}
        />
      </main>
    </div>
  );
}
