"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  HardDrive,
  KeyRound,
  Pencil,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type { DoctorCaseRole, HospitalRole } from "@/db/schema";
import { toast } from "sonner";
import { DOCTOR_TITLE_OPTIONS } from "@/lib/constants";
import { compressAvatarFile } from "@/lib/avatar-upload";
import { AdminEditHospitalModal } from "@/components/AdminEditHospitalModal";
import { AdminEditUserModal } from "@/components/AdminEditUserModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CustomSelect } from "@/components/CustomSelect";
import { HospitalLocationLink } from "@/components/HospitalLocationLink";
import { UserAvatar } from "@/components/UserAvatar";

interface HospitalItem {
  id: string;
  slug?: string | null;
  name: string;
  code: string | null;
  location: string | null;
  isActive: boolean;
  memberCount: number;
  patientCount: number;
  createdAt: string;
}

interface MembershipItem {
  id: string;
  userId: string;
  hospitalId: string;
  hospitalName: string;
  role: HospitalRole;
}

interface UserItem {
  id: string;
  username: string;
  fullName: string;
  isSuperAdmin: boolean;
  isActive: boolean;
  title?: string | null;
  subspecialty?: string | null;
  phone?: string | null;
  email?: string | null;
  defaultDoctorRole?: DoctorCaseRole | null;
  avatarColor?: string | null;
  avatarUrl?: string | null;
  createdAt: string;
  memberships: MembershipItem[];
  googleDriveEmail?: string | null;
}

interface StorageUsageResponse {
  providers: {
    provider: "b2" | "cloudinary" | "neon";
    label: string;
    configured: boolean;
    usedBytes: number;
    capBytes: number;
    fileCount: number;
    percentUsed: number;
  }[];
  googleDrive?: {
    usedBytes: number;
    fileCount: number;
    connectedUsers: number;
  };
  totalUsedBytes: number;
  totalCapBytes: number;
  totalFiles: number;
}

function formatStorageSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function AdminDashboardClient() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"hospitals" | "users">("hospitals");
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [storage, setStorage] = useState<StorageUsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create hospital form
  const [hName, setHName] = useState("");
  const [hCode, setHCode] = useState("");
  const [hLocation, setHLocation] = useState("");
  const [creatingHospital, setCreatingHospital] = useState(false);

  // Create user form
  const [uFullName, setUFullName] = useState("");
  const [uUsername, setUUsername] = useState("");
  const [uPassword, setUPassword] = useState("");
  const [uTitle, setUTitle] = useState("");
  const [uPhone, setUPhone] = useState("");
  const [uAvatarUrl, setUAvatarUrl] = useState<string | null>(null);
  const uAvatarInputRef = useRef<HTMLInputElement>(null);
  const [uHospitalId, setUHospitalId] = useState("");
  const [uRole, setURole] = useState<HospitalRole>("DOCTOR");
  const [creatingUser, setCreatingUser] = useState(false);

  // Edit modals
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [editingHospital, setEditingHospital] = useState<HospitalItem | null>(null);

  // Assign membership inline modal/state
  const [assignUserId, setAssignUserId] = useState<string | null>(null);
  const [assignHospitalId, setAssignHospitalId] = useState("");
  const [assignRole, setAssignRole] = useState<HospitalRole>("DOCTOR");

  // Reset password state
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");

  // Simplified collapsible UI toggles
  const [showAddHospital, setShowAddHospital] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [showStorageDetails, setShowStorageDetails] = useState(false);

  // In-app confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: "hospital"; item: HospitalItem }
    | { type: "user"; item: UserItem }
    | null
  >(null);
  const [deletingTarget, setDeletingTarget] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [hRes, uRes, sRes] = await Promise.all([
        fetch("/api/admin/hospitals"),
        fetch("/api/admin/users"),
        fetch("/api/admin/storage"),
      ]);
      if (!hRes.ok || !uRes.ok) {
        throw new Error("Failed to load admin data");
      }
      const hData = await hRes.json();
      const uData = await uRes.json();
      setHospitals(hData.hospitals || []);
      setUsers(uData.users || []);
      if (sRes.ok) {
        setStorage(await sRes.json());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function showNotice(msg: string) {
    toast.success(msg);
  }

  async function handleCreateHospital(e: React.FormEvent) {
    e.preventDefault();
    setCreatingHospital(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/hospitals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: hName,
          code: hCode || null,
          location: hLocation || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create hospital");
      setHName("");
      setHCode("");
      setHLocation("");
      setShowAddHospital(false);
      showNotice(`Hospital "${data.hospital.name}" created.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setCreatingHospital(false);
    }
  }

  async function handleToggleHospital(h: HospitalItem) {
    const res = await fetch(`/api/admin/hospitals/${h.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !h.isActive }),
    });
    if (res.ok) {
      showNotice(
        `Hospital "${h.name}" ${h.isActive ? "deactivated" : "activated"}.`
      );
      await loadData();
    }
  }

  function handleDeleteHospital(h: HospitalItem) {
    setDeleteTarget({ type: "hospital", item: h });
  }

  async function handleNewUserAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const compressed = await compressAvatarFile(file);
      setUAvatarUrl(compressed);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not read image.");
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreatingUser(true);
    setError(null);
    try {
      const assignments = uHospitalId
        ? [{ hospitalId: uHospitalId, role: uRole }]
        : [];
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: uFullName,
          username: uUsername,
          password: uPassword,
          title: uTitle || null,
          phone: uPhone || null,
          avatarUrl: uAvatarUrl,
          assignments,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create user");
      setUFullName("");
      setUUsername("");
      setUPassword("");
      setUTitle("");
      setUPhone("");
      setUAvatarUrl(null);
      setShowAddUser(false);
      setUHospitalId("");
      setURole("DOCTOR");
      showNotice(`User "${data.user.username}" created.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleAssignMembership(e: React.FormEvent) {
    e.preventDefault();
    if (!assignUserId || !assignHospitalId) return;
    const res = await fetch("/api/admin/memberships", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: assignUserId,
        hospitalId: assignHospitalId,
        role: assignRole,
      }),
    });
    if (res.ok) {
      setAssignUserId(null);
      setAssignHospitalId("");
      showNotice("Hospital role assigned.");
      await loadData();
    }
  }

  async function handleRevokeMembership(userId: string, hospitalId: string) {
    const res = await fetch(
      `/api/admin/memberships?userId=${encodeURIComponent(userId)}&hospitalId=${encodeURIComponent(hospitalId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      showNotice("Hospital access revoked.");
      await loadData();
    }
  }

  async function handleToggleUser(u: UserItem) {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    if (res.ok) {
      showNotice(
        `Account "${u.username}" ${u.isActive ? "deactivated & signed out" : "reactivated"}.`
      );
      await loadData();
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetUserId || newPassword.length < 6) return;
    const res = await fetch(`/api/admin/users/${resetUserId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword }),
    });
    if (res.ok) {
      setResetUserId(null);
      setNewPassword("");
      showNotice("Password updated and previous sessions revoked.");
    } else {
      const data = await res.json();
      setError(data.error || "Password update failed.");
    }
  }

  function handleDeleteUser(u: UserItem) {
    setDeleteTarget({ type: "user", item: u });
  }

  async function confirmDeleteTarget() {
    if (!deleteTarget) return;
    setDeletingTarget(true);
    try {
      if (deleteTarget.type === "hospital") {
        const res = await fetch(`/api/admin/hospitals/${deleteTarget.item.id}`, {
          method: "DELETE",
        });
        if (res.ok) {
          showNotice(`Hospital "${deleteTarget.item.name}" deleted.`);
          await loadData();
        } else {
          toast.error("Failed to delete hospital.");
        }
      } else {
        const res = await fetch(`/api/admin/users/${deleteTarget.item.id}`, {
          method: "DELETE",
        });
        if (res.ok) {
          showNotice(`User "${deleteTarget.item.username}" deleted.`);
          await loadData();
        } else {
          toast.error("Failed to delete user.");
        }
      }
      setDeleteTarget(null);
    } finally {
      setDeletingTarget(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Clean, Minimal Header + Tabs + Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Admin Dashboard
          </h1>
          <button
            type="button"
            onClick={() =>
              activeTab === "hospitals"
                ? setShowAddHospital((v) => !v)
                : setShowAddUser((v) => !v)
            }
            className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {activeTab === "hospitals" ? "Add Hospital" : "Add Staff"}
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex flex-1 sm:flex-none rounded-xl bg-white p-1 border border-slate-200 shadow-xs">
            <button
              onClick={() => setActiveTab("hospitals")}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                activeTab === "hospitals"
                  ? "bg-[#16325c] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Building2 className="w-4 h-4 shrink-0" />
              <span>Hospitals ({hospitals.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("users")}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                activeTab === "users"
                  ? "bg-[#16325c] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Staff ({users.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              activeTab === "hospitals"
                ? setShowAddHospital((v) => !v)
                : setShowAddUser((v) => !v)
            }
            className="hidden sm:inline-flex items-center justify-center gap-1.5 sm:min-w-[148px] px-4 py-2 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-sm font-semibold shadow-xs transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            {activeTab === "hospitals" ? "Add Hospital" : "Add Staff"}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 shadow-xs"
            >
              <div className="h-5 w-48 rounded bg-slate-200 animate-pulse" />
              <div className="h-4 w-36 rounded bg-slate-100 animate-pulse" />
            </div>
          ))}
        </div>
      ) : activeTab === "hospitals" ? (
        <div className="space-y-4">
          {/* Collapsible Add Hospital Form */}
          {showAddHospital && (
            <form
              onSubmit={handleCreateHospital}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#16325c]" /> New Hospital
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddHospital(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Hospital Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={hName}
                    onChange={(e) => setHName(e.target.value)}
                    placeholder="e.g. Cairo University Orthopedics"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Short Code (optional)
                  </label>
                  <input
                    type="text"
                    value={hCode}
                    onChange={(e) => setHCode(e.target.value)}
                    placeholder="e.g. CUH-ORTHO"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Location / City (optional)
                  </label>
                  <input
                    type="text"
                    value={hLocation}
                    onChange={(e) => setHLocation(e.target.value)}
                    placeholder="e.g. Cairo, Egypt"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddHospital(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingHospital}
                  className="px-5 py-2 rounded-lg bg-[#16325c] hover:bg-[#1e4278] text-white text-xs font-semibold transition disabled:opacity-60 cursor-pointer"
                >
                  {creatingHospital ? "Creating..." : "Create Hospital"}
                </button>
              </div>
            </form>
          )}

          {/* Hospitals List (Front & Center) */}
          <div className="space-y-3">
            {hospitals.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  No hospitals created yet.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddHospital(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16325c] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add First Hospital
                </button>
              </div>
            ) : (
              hospitals.map((h) => {
                const hospKey = h.slug || h.id;
                return (
                  <div
                    key={h.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-sky-50 text-[#16325c] flex items-center justify-center shrink-0 mt-0.5">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            href={`/hospitals/${hospKey}`}
                            className="text-base font-bold text-slate-900 hover:text-[#16325c] hover:underline"
                          >
                            {h.name}
                          </Link>
                          {h.code && (
                            <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                              {h.code}
                            </span>
                          )}
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                              h.isActive
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {h.isActive ? "Active" : "Inactive"}
                          </span>
                        </div>
                        {h.location && (
                          <HospitalLocationLink location={h.location} />
                        )}
                        <div className="flex items-center gap-4 text-xs text-slate-600 pt-1">
                          <Link
                            href={`/hospitals/${hospKey}/team`}
                            className="hover:text-[#16325c] hover:underline"
                          >
                            <strong>{h.memberCount}</strong> assigned staff
                          </Link>
                          <Link
                            href={`/hospitals/${hospKey}`}
                            className="hover:text-[#16325c] hover:underline"
                          >
                            <strong>{h.patientCount}</strong> patient profiles
                          </Link>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/hospitals/${hospKey}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#16325c] hover:bg-[#1e4278] text-white text-xs font-semibold transition shadow-2xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Open Patients
                      </Link>
                      <Link
                        href={`/hospitals/${hospKey}/team`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                        title="Hospital Team Directory"
                      >
                        <Users className="w-3.5 h-3.5" /> Team
                      </Link>
                      <Link
                        href={`/hospitals/${hospKey}/trash`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                        title="Recently Deleted Patients"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Trash
                      </Link>
                      <button
                        type="button"
                        onClick={() => setEditingHospital(h)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                        title="Edit hospital details"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleHospital(h)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        {h.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteHospital(h)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Delete hospital"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Collapsible Create Staff User Form */}
          {showAddUser && (
            <form
              onSubmit={handleCreateUser}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#16325c]" /> New Staff
                  Account
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pb-3 border-b border-slate-100">
              <div className="relative shrink-0">
                <input
                  ref={uAvatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  onChange={handleNewUserAvatar}
                  className="hidden"
                />
                <UserAvatar
                  fullName={uFullName || "New Staff"}
                  username={uUsername || "?"}
                  avatarUrl={uAvatarUrl}
                  className="w-12 h-12 rounded-xl text-sm ring-1 ring-slate-200"
                />
                <button
                  type="button"
                  onClick={() => uAvatarInputRef.current?.click()}
                  title="Upload staff photo (optional)"
                  className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#16325c] hover:bg-[#1d4278] text-white ring-2 ring-white flex items-center justify-center cursor-pointer"
                >
                  <Camera className="w-3 h-3" />
                </button>
              </div>
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                <span>Optional staff photo (they can also upload or change it in their profile).</span>
                {uAvatarUrl && (
                  <button
                    type="button"
                    onClick={() => setUAvatarUrl(null)}
                    className="text-red-600 font-semibold hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={uFullName}
                  onChange={(e) => setUFullName(e.target.value)}
                  placeholder="Dr. Ahmed Hassan"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Username / Email *
                </label>
                <input
                  type="text"
                  required
                  value={uUsername}
                  onChange={(e) => setUUsername(e.target.value)}
                  placeholder="dr.ahmed"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Password *
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={uPassword}
                  onChange={(e) => setUPassword(e.target.value)}
                  placeholder="Min 6 chars"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Clinical Title (optional)
                </label>
                <select
                  value={uTitle}
                  onChange={(e) => setUTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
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
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Phone / WhatsApp (optional)
                </label>
                <input
                  type="tel"
                  value={uPhone}
                  onChange={(e) => setUPhone(e.target.value)}
                  placeholder="+20 1X XXXX XXXX"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Initial Hospital
                </label>
                <CustomSelect
                  value={uHospitalId}
                  onChange={setUHospitalId}
                  placeholder="-- Assign later --"
                  options={[
                    { value: "", label: "Assign later" },
                    ...hospitals.map((h) => ({
                      value: h.id,
                      label: h.name,
                      sublabel: h.code ?? undefined,
                    })),
                  ]}
                />
              </div>
              {uHospitalId && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Role in Hospital
                  </label>
                  <CustomSelect
                    value={uRole}
                    onChange={(v) => setURole(v as HospitalRole)}
                    options={[
                      { value: "DOCTOR", label: "Doctor" },
                      { value: "SUPERVISOR", label: "Supervisor" },
                    ]}
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddUser(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingUser}
                className="px-5 py-2 rounded-lg bg-[#16325c] hover:bg-[#1e4278] text-white text-xs font-semibold transition disabled:opacity-60 cursor-pointer"
              >
                {creatingUser ? "Creating..." : "Create Account"}
              </button>
            </div>
          </form>
          )}

          {/* Mobile Staff Cards (< md) */}
          <div className="md:hidden space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      fullName={u.fullName}
                      username={u.username}
                      avatarUrl={u.avatarUrl}
                      avatarColor={u.avatarColor}
                      className="w-10 h-10 rounded-xl text-sm"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {u.fullName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono truncate">
                        {u.username}
                      </div>
                      {(u.title || u.subspecialty) && (
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {[u.title, u.subspecialty].filter(Boolean).join(" · ")}
                        </div>
                      )}
                    </div>
                  </div>
                  {u.isSuperAdmin ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 whitespace-nowrap shrink-0">
                      <Shield className="w-3 h-3" /> Super Admin
                    </span>
                  ) : u.isActive ? (
                    <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 whitespace-nowrap shrink-0">
                      Active
                    </span>
                  ) : (
                    <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 whitespace-nowrap shrink-0">
                      Disabled
                    </span>
                  )}
                </div>

                <div>
                  {u.isSuperAdmin ? (
                    <span className="text-xs text-slate-500">
                      Full access to all hospitals
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {u.memberships.length === 0 && (
                        <span className="text-xs text-slate-400 italic">
                          No hospitals assigned
                        </span>
                      )}
                      {u.memberships.map((m) => (
                        <span
                          key={m.id}
                          className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${
                            m.role === "SUPERVISOR"
                              ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
                              : "bg-sky-50 text-sky-800 border border-sky-200"
                          }`}
                        >
                          <span>{m.hospitalName}</span>
                          <span className="text-[10px] uppercase font-bold opacity-80">
                            ({m.role})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleRevokeMembership(u.id, m.hospitalId)
                            }
                            className="hover:text-red-600 cursor-pointer"
                            title="Revoke access"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setAssignUserId(u.id);
                          setAssignHospitalId(hospitals[0]?.id || "");
                          setAssignRole("DOCTOR");
                        }}
                        className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border border-dashed border-slate-300 text-slate-600 hover:border-[#16325c] hover:text-[#16325c] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Assign
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditingUser(u)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetUserId(u.id);
                      setNewPassword("");
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" /> Password
                  </button>
                  {!u.isSuperAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleUser(u)}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        {u.isActive ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Delete user"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Users Table (md+) */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase whitespace-nowrap">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Hospital Access & Roles</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <UserAvatar
                            fullName={u.fullName}
                            username={u.username}
                            avatarUrl={u.avatarUrl}
                            avatarColor={u.avatarColor}
                            className="w-10 h-10 rounded-xl text-sm"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-slate-900">
                                {u.fullName}
                              </span>
                              {u.googleDriveEmail && (
                                <span
                                  title={`Google Drive connected: ${u.googleDriveEmail}`}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
                                >
                                  <HardDrive className="w-2.5 h-2.5" /> Drive
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              {u.username}
                            </div>
                            {(u.title || u.subspecialty || u.phone) && (
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[260px]">
                                {[u.title, u.subspecialty, u.phone]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {u.isSuperAdmin ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            <Shield className="w-3 h-3" /> Super Admin
                          </span>
                        ) : u.isActive ? (
                          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                            Active
                          </span>
                        ) : (
                          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-red-50 text-red-700">
                            Disabled
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {u.isSuperAdmin ? (
                          <span className="text-xs text-slate-500">
                            Full access to all hospitals
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {u.memberships.length === 0 && (
                              <span className="text-xs text-slate-400 italic">
                                No hospitals assigned
                              </span>
                            )}
                            {u.memberships.map((m) => (
                              <span
                                key={m.id}
                                className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${
                                  m.role === "SUPERVISOR"
                                    ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
                                    : "bg-sky-50 text-sky-800 border border-sky-200"
                                }`}
                              >
                                <span>{m.hospitalName}</span>
                                <span className="text-[10px] uppercase font-bold opacity-80">
                                  ({m.role})
                                </span>
                                <button
                                  onClick={() =>
                                    handleRevokeMembership(u.id, m.hospitalId)
                                  }
                                  className="hover:text-red-600 cursor-pointer"
                                  title="Revoke access"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                            <button
                              onClick={() => {
                                setAssignUserId(u.id);
                                setAssignHospitalId(hospitals[0]?.id || "");
                                setAssignRole("DOCTOR");
                              }}
                              className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full border border-dashed border-slate-300 text-slate-600 hover:border-[#16325c] hover:text-[#16325c] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" /> Assign
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingUser(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs text-slate-700 cursor-pointer"
                            title="Edit profile & photo"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            onClick={() => {
                              setResetUserId(u.id);
                              setNewPassword("");
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs text-slate-700 cursor-pointer"
                            title="Reset password"
                          >
                            <KeyRound className="w-3.5 h-3.5" /> Password
                          </button>
                          {!u.isSuperAdmin && (
                            <>
                              <button
                                onClick={() => handleToggleUser(u)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs text-slate-700 cursor-pointer"
                              >
                                {u.isActive ? "Disable" : "Enable"}
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                                title="Delete user"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Assign Hospital Modal */}
      {assignUserId && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAssignMembership}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Assign User to Hospital
              </h3>
              <button
                type="button"
                onClick={() => setAssignUserId(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Hospital
              </label>
              <CustomSelect
                value={assignHospitalId}
                onChange={setAssignHospitalId}
                placeholder="Select hospital..."
                options={hospitals.map((h) => ({
                  value: h.id,
                  label: h.name,
                  sublabel: h.code ?? undefined,
                }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Role
              </label>
              <CustomSelect
                value={assignRole}
                onChange={(v) => setAssignRole(v as HospitalRole)}
                options={[
                  { value: "DOCTOR", label: "Doctor" },
                  { value: "SUPERVISOR", label: "Supervisor" },
                ]}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssignUserId(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#16325c] text-white text-sm font-semibold cursor-pointer"
              >
                Save Assignment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetUserId && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleResetPassword}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Set New Password
              </h3>
              <button
                type="button"
                onClick={() => setResetUserId(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                New Password (min 6 characters)
              </label>
              <input
                type="text"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetUserId(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#16325c] text-white text-sm font-semibold cursor-pointer"
              >
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Compact Collapsible Storage Bar (Tucked at Bottom) */}
      {storage && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setShowStorageDetails((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs text-slate-600 hover:bg-slate-50 transition cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <HardDrive className="w-4 h-4 text-[#16325c] shrink-0" />
                <span className="font-semibold text-slate-800">Storage:</span>
                <span className="truncate">
                  <strong>{formatStorageSize(storage.totalUsedBytes)}</strong> /{" "}
                  {formatStorageSize(storage.totalCapBytes)} ({storage.totalFiles}{" "}
                  files)
                </span>
              </div>
              {storage.totalCapBytes > 0 && (
                <div className="hidden sm:block w-28 h-1.5 bg-slate-200 rounded-full overflow-hidden shrink-0">
                  <div
                    className={`h-full rounded-full transition-all ${
                      storage.totalUsedBytes / storage.totalCapBytes > 0.85
                        ? "bg-amber-500"
                        : "bg-[#16325c] dark:bg-sky-400"
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          (storage.totalUsedBytes / storage.totalCapBytes) * 100,
                          storage.totalFiles > 0 ? 3 : 0
                        )
                      )}%`,
                    }}
                  />
                </div>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16325c] shrink-0">
              {showStorageDetails ? (
                <>
                  Hide <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  Details <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </span>
          </button>

          {showStorageDetails && (
            <div className="px-4 pb-4 pt-1 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {storage.googleDrive && (
                <div className="rounded-xl border border-emerald-200 bg-slate-50/60 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      Google Drive (Per-User)
                    </span>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      {storage.googleDrive.connectedUsers} connected
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{
                        width: `${storage.googleDrive.fileCount > 0 ? 100 : 0}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span>
                      {formatStorageSize(storage.googleDrive.usedBytes)} (User
                      Quota)
                    </span>
                    <span>{storage.googleDrive.fileCount} files</span>
                  </div>
                </div>
              )}
              {storage.providers.map((p) => (
                <div
                  key={p.provider}
                  className={`rounded-xl border p-3 space-y-2 ${
                    p.configured
                      ? "border-slate-200 bg-slate-50/60"
                      : "border-dashed border-slate-200 bg-slate-50/30 opacity-70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      {p.label}
                    </span>
                    <span
                      className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                        p.configured
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {p.configured ? "Active" : "Not Connected"}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        p.percentUsed > 85
                          ? "bg-amber-500"
                          : "bg-[#16325c] dark:bg-sky-400"
                      }`}
                      style={{
                        width: `${Math.max(p.percentUsed, p.fileCount > 0 ? 3 : 0)}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span>
                      {formatStorageSize(p.usedBytes)} /{" "}
                      {formatStorageSize(p.capBytes)}
                    </span>
                    <span>{p.fileCount} files</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <AdminEditHospitalModal
        hospital={editingHospital}
        onClose={() => setEditingHospital(null)}
        onSaved={() => {
          void loadData();
        }}
      />
      <AdminEditUserModal
        user={editingUser}
        onClose={() => setEditingUser(null)}
        onSaved={() => {
          void loadData();
          router.refresh();
        }}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.type === "hospital"
            ? `Delete "${deleteTarget.item.name}"?`
            : deleteTarget?.type === "user"
            ? `Delete "${deleteTarget.item.username}"?`
            : "Confirm Delete"
        }
        description={
          deleteTarget?.type === "hospital"
            ? `This permanently removes "${deleteTarget.item.name}" and all of its patient profiles and attachments.`
            : deleteTarget?.type === "user"
            ? `This permanently removes the account for "${deleteTarget.item.fullName}" (${deleteTarget.item.username}) and revokes all active sessions.`
            : ""
        }
        confirmLabel={
          deleteTarget?.type === "hospital" ? "Delete Hospital" : "Delete User"
        }
        loading={deletingTarget}
        onConfirm={confirmDeleteTarget}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
