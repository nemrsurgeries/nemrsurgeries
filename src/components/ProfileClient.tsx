"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Save,
  Shield,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  Tablet,
  Trash2,
  Unplug,
  Upload,
  User,
} from "lucide-react";
import { toast } from "sonner";
import type { DoctorCaseRole } from "@/db/schema";
import type { UserHospitalAccess } from "@/lib/auth";
import {
  AVATAR_COLOR_OPTIONS,
  DOCTOR_CASE_ROLE_OPTIONS,
  DOCTOR_TITLE_OPTIONS,
  ORTHOPEDIC_SUBSPECIALTY_OPTIONS,
} from "@/lib/constants";
import { compressAvatarFile } from "@/lib/avatar-upload";
import { isLocationUrl } from "@/components/HospitalLocationLink";
import { UserAvatar } from "@/components/UserAvatar";

export interface ProfileUserState {
  id: string;
  username: string;
  fullName: string;
  isSuperAdmin: boolean;
  title: string;
  subspecialty: string;
  email: string;
  phone: string;
  bio: string;
  defaultDoctorRole: DoctorCaseRole | "";
  avatarColor: string;
  avatarUrl: string | null;
  createdAt: string | null;
}

export interface SessionItem {
  id: string;
  isCurrent: boolean;
  deviceLabel: string;
  deviceType: "mobile" | "tablet" | "desktop";
  ipAddress: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
}

interface DriveStatus {
  configured: boolean;
  connected: boolean;
  googleEmail: string | null;
}

type ProfileTab = "profile" | "hospitals" | "security" | "integrations";

const TABS: { id: ProfileTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "profile", label: "Profile & Clinical", icon: User },
  { id: "hospitals", label: "Hospitals & Roles", icon: Building2 },
  { id: "security", label: "Security & Devices", icon: Shield },
  { id: "integrations", label: "Integrations", icon: HardDrive },
];

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatMonthYear(iso: string | null): string | null {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return null;
  }
}

export function ProfileClient({
  initialUser,
  hospitals,
  initialSessions,
  stats,
}: {
  initialUser: ProfileUserState;
  hospitals: UserHospitalAccess[];
  initialSessions: SessionItem[];
  stats: {
    patientsCreated: number;
    patientsTouched: number;
  };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab") as ProfileTab | null;

  const [activeTab, setActiveTab] = useState<ProfileTab>(
    requestedTab && TABS.some((t) => t.id === requestedTab)
      ? requestedTab
      : "profile"
  );

  // Profile form state
  const [form, setForm] = useState<ProfileUserState>(initialUser);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    JSON.stringify(initialUser)
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Avatar upload state
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialUser.avatarUrl
  );
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signOutOtherDevices, setSignOutOtherDevices] = useState(true);
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  // Sessions state
  const [sessions, setSessions] = useState<SessionItem[]>(initialSessions);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);

  // Google Drive status
  const [driveStatus, setDriveStatus] = useState<DriveStatus | null>(null);
  const [disconnectingDrive, setDisconnectingDrive] = useState(false);

  useEffect(() => {
    if (requestedTab && TABS.some((t) => t.id === requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab]);

  useEffect(() => {
    let active = true;
    fetch("/api/integrations/google-drive/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setDriveStatus(data);
      })
      .catch(() => {
        // Ignore transient errors
      });
    return () => {
      active = false;
    };
  }, []);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== savedSnapshot,
    [form, savedSnapshot]
  );

  const memberSince = formatMonthYear(form.createdAt);
  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  async function handleAvatarFileChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const compressed = await compressAvatarFile(file);
      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: compressed }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not upload profile photo.");
        return;
      }
      setAvatarUrl(data.avatarUrl);
      toast.success("Profile photo updated.");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not process image."
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    setRemovingAvatar(true);
    try {
      const res = await fetch("/api/profile/avatar", { method: "DELETE" });
      if (!res.ok) {
        toast.error("Could not remove profile photo.");
        return;
      }
      setAvatarUrl(null);
      toast.success("Profile photo removed.");
      router.refresh();
    } catch {
      toast.error("Network error while removing photo.");
    } finally {
      setRemovingAvatar(false);
    }
  }

  function setField<K extends keyof ProfileUserState>(
    key: K,
    value: ProfileUserState[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      toast.error("Full name must be at least 2 characters.");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          title: form.title.trim() || null,
          subspecialty: form.subspecialty.trim() || null,
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          bio: form.bio.trim() || null,
          defaultDoctorRole: form.defaultDoctorRole || null,
          avatarColor: form.avatarColor || "sky",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save profile.");
        return;
      }

      const nextState: ProfileUserState = {
        ...form,
        fullName: data.user.fullName,
        title: data.user.title ?? "",
        subspecialty: data.user.subspecialty ?? "",
        email: data.user.email ?? "",
        phone: data.user.phone ?? "",
        bio: data.user.bio ?? "",
        defaultDoctorRole: data.user.defaultDoctorRole ?? "",
        avatarColor: data.user.avatarColor ?? "sky",
      };
      setForm(nextState);
      setSavedSnapshot(JSON.stringify(nextState));
      toast.success("Profile updated.");
      router.refresh();
    } catch {
      toast.error("Network error while saving profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirmation do not match.");
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
          signOutOtherDevices,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not change password.");
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      if (signOutOtherDevices) {
        setSessions((prev) => prev.filter((s) => s.isCurrent));
      }
      toast.success(
        data.revokedOtherSessions > 0
          ? `Password updated and signed out ${data.revokedOtherSessions} other device(s).`
          : "Password updated successfully."
      );
    } catch {
      toast.error("Network error while changing password.");
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleRevokeSession(sessionId: string) {
    setRevokingId(sessionId);
    try {
      const res = await fetch(
        `/api/profile/sessions?sessionId=${encodeURIComponent(sessionId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not revoke session.");
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      toast.success("Device session signed out.");
    } catch {
      toast.error("Network error while revoking session.");
    } finally {
      setRevokingId(null);
    }
  }

  async function handleRevokeOtherSessions() {
    setRevokingOthers(true);
    try {
      const res = await fetch("/api/profile/sessions?scope=others", {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not sign out other devices.");
        return;
      }
      setSessions((prev) => prev.filter((s) => s.isCurrent));
      toast.success(
        data.revokedCount > 0
          ? `Signed out ${data.revokedCount} other device(s).`
          : "No other active devices found."
      );
    } catch {
      toast.error("Network error while signing out other devices.");
    } finally {
      setRevokingOthers(false);
    }
  }

  function handleConnectDrive() {
    if (driveStatus && !driveStatus.configured) {
      toast.error("Google Drive OAuth is not configured on the server yet.");
      return;
    }
    const returnTo = encodeURIComponent("/profile?tab=integrations");
    window.location.href = `/api/integrations/google-drive/connect?returnTo=${returnTo}`;
  }

  async function handleDisconnectDrive() {
    setDisconnectingDrive(true);
    try {
      const res = await fetch("/api/integrations/google-drive/disconnect", {
        method: "DELETE",
      });
      if (res.ok) {
        setDriveStatus((prev) =>
          prev ? { ...prev, connected: false, googleEmail: null } : prev
        );
        toast.success("Google Drive disconnected.");
      } else {
        toast.error("Failed to disconnect Google Drive.");
      }
    } finally {
      setDisconnectingDrive(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Hero Profile Card */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="h-20 sm:h-24 bg-gradient-to-r from-[#16325c] via-[#1d4278] to-sky-700" />
        <div className="px-5 sm:px-7 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12">
            <div className="flex items-end gap-4 min-w-0">
              <div className="relative group shrink-0">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  onChange={handleAvatarFileChange}
                  className="hidden"
                />
                <UserAvatar
                  fullName={form.fullName}
                  username={form.username}
                  avatarUrl={avatarUrl}
                  avatarColor={form.avatarColor}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl ring-4 ring-white text-2xl sm:text-3xl shadow-md"
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  title="Upload profile photo"
                  aria-label="Upload profile photo"
                  className="absolute inset-0 rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 focus:opacity-100 transition flex flex-col items-center justify-center text-white text-[11px] font-semibold gap-1 cursor-pointer disabled:cursor-wait"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <Camera className="w-5 h-5" />
                      <span>Change</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  title="Upload profile photo"
                  aria-label="Upload profile photo"
                  className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#16325c] hover:bg-[#1d4278] text-white ring-2 ring-white shadow-md flex items-center justify-center transition cursor-pointer"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <div className="pb-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
                    {form.fullName || form.username}
                  </h1>
                  {form.isSuperAdmin && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Super Admin
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-600 mt-1">
                  <span className="font-mono text-slate-500">@{form.username}</span>
                  {form.title && (
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <Stethoscope className="w-3.5 h-3.5 text-sky-600" />
                      {form.title}
                    </span>
                  )}
                  {form.subspecialty && (
                    <span className="text-slate-500">• {form.subspecialty}</span>
                  )}
                  {memberSince && (
                    <span className="text-slate-400">• Joined {memberSince}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
              <Link
                href="/my-cases"
                title="Open My Surgical Logbook"
                className="rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 px-3 py-2 text-center transition"
              >
                <div className="text-lg font-bold text-slate-900">
                  {stats.patientsTouched}
                </div>
                <div className="text-[11px] text-sky-700 font-medium">Cases →</div>
              </Link>
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-center">
                <div className="text-lg font-bold text-slate-900">
                  {hospitals.length}
                </div>
                <div className="text-[11px] text-slate-500">Hospitals</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-center">
                <div className="text-lg font-bold text-slate-900">
                  {sessions.length}
                </div>
                <div className="text-[11px] text-slate-500">Devices</div>
              </div>
            </div>
          </div>

          {form.bio && (
            <p className="mt-4 text-sm text-slate-600 leading-relaxed max-w-3xl">
              {form.bio}
            </p>
          )}
        </div>
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                active
                  ? "bg-[#16325c] text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Profile & Clinical Info */}
      {activeTab === "profile" && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Personal & Clinical Profile
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Keep your clinical details up to date. Your default surgical role will
                auto-fill whenever you add a new patient.
              </p>
            </div>
            {isDirty && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 self-start sm:self-auto">
                Unsaved changes
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setField("fullName", e.target.value)}
                placeholder="e.g. Dr. Ahmed El-Nemr"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username
              </label>
              <input
                type="text"
                value={form.username}
                disabled
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500 font-mono cursor-not-allowed"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Usernames are managed by the Super Admin.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Clinical Title / Rank
              </label>
              <select
                value={form.title}
                onChange={(e) => setField("title", e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
              >
                <option value="">Select title...</option>
                {DOCTOR_TITLE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Orthopedic Subspecialty
              </label>
              <select
                value={form.subspecialty}
                onChange={(e) => setField("subspecialty", e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
              >
                <option value="">Select subspecialty...</option>
                {ORTHOPEDIC_SUBSPECIALTY_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Default Role in Patient Cases
              </label>
              <select
                value={form.defaultDoctorRole}
                onChange={(e) =>
                  setField("defaultDoctorRole", e.target.value as DoctorCaseRole | "")
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
              >
                <option value="">No default (select per case)</option>
                {DOCTOR_CASE_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                Automatically selected when you add a new patient.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Phone / WhatsApp
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setField("phone", e.target.value)}
                  placeholder="+20 1X XXXX XXXX"
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setField("email", e.target.value)}
                  placeholder="doctor@hospital.org"
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Short Bio / Clinical Notes
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={form.bio}
                onChange={(e) => setField("bio", e.target.value)}
                placeholder="Optional short bio, hospital department, or on-call notes..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c] resize-y"
              />
              <div className="text-right text-[11px] text-slate-400 mt-1">
                {form.bio.length}/500
              </div>
            </div>

            <div className="sm:col-span-2 pt-2 border-t border-slate-100 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Profile Photo
                  </label>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Upload a JPG, PNG, or WebP photo. It will be automatically
                    cropped to a crisp square.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16325c] hover:bg-[#1d4278] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {avatarUrl ? "Change Photo" : "Upload Photo"}
                  </button>
                  {avatarUrl && (
                    <button
                      type="button"
                      disabled={removingAvatar}
                      onClick={handleRemoveAvatar}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {removingAvatar ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {!avatarUrl && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Fallback Initials Color (when no photo is uploaded)
                  </label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {AVATAR_COLOR_OPTIONS.map((color) => {
                      const selected = form.avatarColor === color.id;
                      return (
                        <button
                          key={color.id}
                          type="button"
                          onClick={() => setField("avatarColor", color.id)}
                          title={color.label}
                          aria-label={color.label}
                          style={{ backgroundColor: color.hex }}
                          className={`w-9 h-9 rounded-xl flex items-center justify-center text-white transition cursor-pointer ${
                            selected
                              ? "ring-2 ring-offset-2 ring-[#16325c] scale-105"
                              : "opacity-80 hover:opacity-100"
                          }`}
                        >
                          {selected && <Check className="w-4 h-4" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="submit"
              disabled={savingProfile || !isDirty}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16325c] hover:bg-[#1d4278] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Save Changes
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Hospitals & Roles */}
      {activeTab === "hospitals" && (
        <section className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6">
            <h2 className="text-lg font-bold text-slate-900">
              Assigned Hospitals & Access Roles
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {form.isSuperAdmin
                ? "As Super Admin, you have full administrative access to all active hospitals."
                : "Hospital assignments and roles are managed by your Super Admin."}
            </p>
          </div>

          {hospitals.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
              <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                No hospitals assigned yet.
              </p>
              <p className="text-xs text-slate-500">
                Contact the Super Admin to be added to a hospital workspace.
              </p>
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
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-[#16325c]">
                        {h.hospitalName}
                      </h3>
                      {h.hospitalCode && (
                        <span className="text-xs font-mono text-slate-500">
                          {h.hospitalCode}
                        </span>
                      )}
                    </div>
                    {h.hospitalLocation && (
                      <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {isLocationUrl(h.hospitalLocation)
                            ? "Map location attached"
                            : h.hospitalLocation}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs font-semibold text-[#16325c] pt-2 border-t border-slate-100">
                    <span>Open Workspace</span>
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Security & Devices */}
      {activeTab === "security" && (
        <div className="space-y-6">
          {/* Change Password */}
          <form
            onSubmit={handleChangePassword}
            className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-5"
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#16325c] flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Change Password
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    Use a strong password of at least 8 characters to protect patient
                    records.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg bg-slate-100 cursor-pointer shrink-0"
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Hide
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Show
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Current Password
                </label>
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  New Password
                </label>
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={signOutOtherDevices}
                onChange={(e) => setSignOutOtherDevices(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#16325c] focus:ring-[#16325c]"
              />
              Sign out all other active devices after changing password
            </label>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={changingPassword}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16325c] hover:bg-[#1d4278] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-50"
              >
                {changingPassword ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                Update Password
              </button>
            </div>
          </form>

          {/* Active Sessions */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Active Devices & Sessions
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Review devices currently signed in to your account and revoke any
                  unrecognized session.
                </p>
              </div>
              {otherSessionsCount > 0 && (
                <button
                  type="button"
                  disabled={revokingOthers}
                  onClick={handleRevokeOtherSessions}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {revokingOthers ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogOut className="w-3.5 h-3.5" />
                  )}
                  Sign out {otherSessionsCount} other device
                  {otherSessionsCount > 1 ? "s" : ""}
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {sessions.map((s) => {
                const DeviceIcon =
                  s.deviceType === "mobile"
                    ? Smartphone
                    : s.deviceType === "tablet"
                    ? Tablet
                    : Laptop;
                return (
                  <div
                    key={s.id}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          s.isCurrent
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <DeviceIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {s.deviceLabel}
                          </span>
                          {s.isCurrent && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                              Current device
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-x-2">
                          <span>Signed in {formatDateTime(s.createdAt)}</span>
                          {s.ipAddress && <span>• IP {s.ipAddress}</span>}
                        </div>
                      </div>
                    </div>

                    {!s.isCurrent && (
                      <button
                        type="button"
                        disabled={revokingId === s.id}
                        onClick={() => handleRevokeSession(s.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {revokingId === s.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        Revoke
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Tab 4: Integrations */}
      {activeTab === "integrations" && (
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-5">
          <div className="flex items-start gap-3 pb-4 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#16325c] flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Google Drive Storage
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Connect your personal Google Drive to automatically save clinical
                uploads (X-rays, CT videos, ECGs, Labs) and patient summaries to a{" "}
                <span className="font-mono text-slate-700">NemrSurgeries</span>{" "}
                folder.
              </p>
            </div>
          </div>

          {!driveStatus ? (
            <div className="flex items-center gap-2 text-sm text-slate-500 py-4">
              <Loader2 className="w-4 h-4 animate-spin" />
              Checking Google Drive status...
            </div>
          ) : driveStatus.connected ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Connected to Google Drive
                </div>
                <p className="text-xs sm:text-sm text-emerald-700 break-all">
                  Account: <span className="font-semibold">{driveStatus.googleEmail}</span>
                </p>
              </div>
              <button
                type="button"
                disabled={disconnectingDrive}
                onClick={handleDisconnectDrive}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50 shrink-0"
              >
                {disconnectingDrive ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Unplug className="w-4 h-4" />
                )}
                Disconnect
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-800">
                  Not connected
                </div>
                <p className="text-xs text-slate-500">
                  {driveStatus.configured
                    ? "Link your Google account to store attachments directly in Drive."
                    : "Google Drive OAuth is not configured on this server yet."}
                </p>
              </div>
              <button
                type="button"
                onClick={handleConnectDrive}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16325c] hover:bg-[#1d4278] text-white text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0"
              >
                <HardDrive className="w-4 h-4" />
                Connect Google Drive
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
