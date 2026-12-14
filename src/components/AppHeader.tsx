"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  LogOut,
  Shield,
  ShieldCheck,
  Stethoscope,
  User,
} from "lucide-react";
import { GoogleDriveConnectButton } from "@/components/GoogleDriveConnectButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserAvatar } from "@/components/UserAvatar";

interface AppHeaderProps {
  user: {
    fullName: string;
    username: string;
    isSuperAdmin: boolean;
    title?: string | null;
    avatarColor?: string | null;
    avatarUrl?: string | null;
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
  const isOnProfile = pathname === "/profile";
  const isOnSchedule = pathname === "/schedule";

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  async function handleLogout() {
    setMenuOpen(false);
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
          {!isOnSchedule && (
            <Link
              href="/schedule"
              className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm p-2 sm:px-3 sm:py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition font-medium"
              title="OR Schedule"
              aria-label="OR Schedule"
            >
              <CalendarClock className="w-4 h-4 text-sky-200 shrink-0" />
              <span className="hidden sm:inline">OR Schedule</span>
            </Link>
          )}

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

          {/* User Profile Dropdown */}
          <div ref={menuRef} className="relative pl-1 sm:pl-2 sm:border-l sm:border-white/20">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              title={`${user.fullName} — Profile & Account`}
              className={`inline-flex items-center gap-2 rounded-xl p-1 sm:pr-2.5 transition cursor-pointer ${
                menuOpen || isOnProfile
                  ? "bg-white/20"
                  : "hover:bg-white/15"
              }`}
            >
              <UserAvatar
                fullName={user.fullName}
                username={user.username}
                avatarUrl={user.avatarUrl}
                avatarColor={user.avatarColor}
                className="w-8 h-8 rounded-lg text-xs ring-1 ring-white/30"
              />
              <div className="hidden lg:flex flex-col items-start leading-tight text-left max-w-[140px]">
                <span className="text-xs font-semibold truncate w-full">
                  {user.fullName}
                </span>
                <span className="text-[11px] text-sky-200 truncate w-full">
                  {user.title || `@${user.username}`}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-sky-200 hidden sm:block transition-transform ${
                  menuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-64 rounded-xl bg-white text-slate-800 shadow-lg border border-slate-200 overflow-hidden z-50"
              >
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-100">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {user.fullName}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    @{user.username}
                    {user.title ? ` • ${user.title}` : ""}
                  </div>
                </div>

                <div className="p-1.5 space-y-0.5">
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
                  >
                    <User className="w-4 h-4 text-[#16325c]" />
                    My Profile & Settings
                  </Link>

                  <Link
                    href="/my-cases"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
                  >
                    <ClipboardList className="w-4 h-4 text-[#16325c]" />
                    My Surgical Logbook
                  </Link>

                  <Link
                    href="/schedule"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
                  >
                    <CalendarClock className="w-4 h-4 text-[#16325c]" />
                    OR Schedule
                  </Link>

                  <Link
                    href="/profile?tab=security"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
                  >
                    <Shield className="w-4 h-4 text-[#16325c]" />
                    Security & Devices
                  </Link>

                  {!isOnSchedule && (
            <Link
              href="/schedule"
              className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm p-2 sm:px-3 sm:py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition font-medium"
              title="OR Schedule"
              aria-label="OR Schedule"
            >
              <CalendarClock className="w-4 h-4 text-sky-200 shrink-0" />
              <span className="hidden sm:inline">OR Schedule</span>
            </Link>
          )}

          {user.isSuperAdmin ? (
                    <Link
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
                    >
                      <ShieldCheck className="w-4 h-4 text-amber-600" />
                      Admin Console
                    </Link>
                  ) : (
                    <Link
                      href="/hospitals"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
                    >
                      <Building2 className="w-4 h-4 text-[#16325c]" />
                      Your Hospitals
                    </Link>
                  )}
                </div>

                <div className="p-1.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold text-red-700 hover:bg-red-50 transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
