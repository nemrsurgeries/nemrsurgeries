import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, ChevronRight, MapPin } from "lucide-react";
import { getCurrentUser, getUserHospitals } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { GoogleDriveConnectBanner } from "@/components/GoogleDriveConnectBanner";
import { isLocationUrl } from "@/components/HospitalLocationLink";

export default async function HospitalsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuperAdmin) redirect("/admin");

  const hospitals = await getUserHospitals(user);

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader user={user} />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <GoogleDriveConnectBanner />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Your Hospitals</h1>
          <p className="text-sm text-slate-600 mt-1">
            Select a hospital workspace to view, add, or update preoperative
            patient profiles.
          </p>
        </div>

        {hospitals.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
            <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">
              No hospitals assigned yet.
            </p>
            <p className="text-xs text-slate-500">
              {user.isSuperAdmin
                ? "Go to the Admin Console to create your first hospital."
                : "Please contact the Super Admin to assign you to a hospital."}
            </p>
            {user.isSuperAdmin && (
              <Link
                href="/admin"
                className="inline-block mt-3 px-4 py-2 rounded-lg bg-[#16325c] text-white text-sm font-semibold"
              >
                Open Admin Console
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {hospitals.map((h) => (
              <Link
                key={h.hospitalId}
                href={`/hospitals/${h.hospitalSlug || h.hospitalId}`}
                className="group bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-[#16325c] hover:shadow-md transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#16325c] flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {h.role.replace("_", " ")}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 group-hover:text-[#16325c]">
                      {h.hospitalName}
                    </h2>
                    {h.hospitalCode && (
                      <span className="text-xs font-mono text-slate-500">
                        {h.hospitalCode}
                      </span>
                    )}
                  </div>
                  {h.hospitalLocation && (
                    <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />{" "}
                      <span className="truncate">
                        {isLocationUrl(h.hospitalLocation)
                          ? "Map location attached"
                          : h.hospitalLocation}
                      </span>
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs font-semibold text-[#16325c] pt-2 border-t border-slate-100">
                  <span>Enter Hospital Workspace</span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
