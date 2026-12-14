import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { listUserScheduleCases } from "@/lib/schedule-query";
import { AppHeader } from "@/components/AppHeader";
import { OrScheduleClient } from "@/components/OrScheduleClient";

export default async function OrSchedulePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { hospitals, cases } = await listUserScheduleCases(user);

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader user={user} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <Suspense fallback={null}>
          <OrScheduleClient initialCases={cases} hospitals={hospitals} />
        </Suspense>
      </main>
    </div>
  );
}
