"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, LogOut, ShieldCheck, Stethoscope } from "lucide-react";
import { GoogleDriveConnectButton } from "@/components/GoogleDriveConnectButton";
import { ThemeToggle } from "@/components/ThemeToggle";

interface AppHeaderProps {
  user: {
    fullName: string;
    username: string;
    isSuperAdmin: boolean;
  };
  currentHospitalName?: string;
  currentRole?: string;
}

export function AppHeader({
  user,
  currentHospitalName,
  currentRole,
}: AppHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isOnAdmin = pathname === "/admin";
  const isOnHospitals = pathname === "/hospitals";

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="bg-[#16325c] text-white shadow-sm sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <Link
            href={user.isSuperAdmin ? "/admin" : "/hospitals"}
            className="flex items-center gap-2 sm:gap-2.5 font-semibold tracking-tight text-white hover:opacity-90 min-w-0"
          >
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <Stethoscope className="w-4 h-4 sm:w-5 sm:h-5 text-sky-200" />
            </span>
            <div className="leading-tight min-w-0">
              <div className="text-sm sm:text-base font-bold truncate">
                NemrSurgeries
              </div>
              <div className="text-[11px] text-sky-200/90 hidden sm:block truncate">
                Orthopedics Pre-Op System
              </div>
            </div>
          </Link>

          {currentHospitalName && (
            <div className="hidden md:flex items-center gap-2 pl-3 ml-1 border-l border-white/20 text-sm text-sky-100 truncate">
              <Building2 className="w-4 h-4 shrink-0 text-sky-300" />
              <span className="font-medium truncate">{currentHospitalName}</span>
              {currentRole && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/15 text-sky-100 uppercase tracking-wide">
                  {currentRole.replace("_", " ")}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {user.isSuperAdmin
            ? !isOnAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm p-2 sm:px-3 sm:py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition font-medium"
                title="Back to Admin Dashboard"
                aria-label="Back to Admin Dashboard"
              >
                <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )
            : !isOnHospitals && (
              <Link
                href="/hospitals"
                className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm p-2 sm:px-3 sm:py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition font-medium"
                title="Your Hospitals"
                aria-label="Your Hospitals"
              >
                <Building2 className="w-4 h-4 text-sky-200 shrink-0" />
                <span className="hidden sm:inline">Hospitals</span>
              </Link>
            )}

          <GoogleDriveConnectButton />

          <ThemeToggle />

          <div className="hidden lg:flex flex-col items-end leading-tight pl-2 border-l border-white/20">
            <span className="text-xs font-semibold">{user.fullName}</span>
            <span className="text-[11px] text-sky-200">{user.username}</span>
          </div>

          <button
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm p-2 sm:px-3 sm:py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/35 text-red-100 transition cursor-pointer"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
