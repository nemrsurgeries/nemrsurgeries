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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={user.isSuperAdmin ? "/admin" : "/hospitals"}
            className="flex items-center gap-2.5 font-semibold tracking-tight text-white hover:opacity-90"
          >
            <span className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <Stethoscope className="w-5 h-5 text-sky-200" />
            </span>
            <div className="leading-tight truncate">
              <div className="text-sm sm:text-base font-bold">NemrSurgeries</div>
              <div className="text-[11px] text-sky-200/90 hidden sm:block">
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

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {user.isSuperAdmin
            ? !isOnAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition font-medium"
                title="Back to Admin Dashboard"
              >
                <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Admin</span>
              </Link>
            )
            : !isOnHospitals && (
              <Link
                href="/hospitals"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition font-medium"
                title="Your Hospitals"
              >
                <Building2 className="w-4 h-4 text-sky-200 shrink-0" />
                <span>Hospitals</span>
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
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/35 text-red-100 transition cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
