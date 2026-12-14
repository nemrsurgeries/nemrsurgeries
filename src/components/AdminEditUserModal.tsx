"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, Save, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import type { DoctorCaseRole } from "@/db/schema";
import {
  DOCTOR_CASE_ROLE_OPTIONS,
  DOCTOR_TITLE_OPTIONS,
  ORTHOPEDIC_SUBSPECIALTY_OPTIONS,
} from "@/lib/constants";
import { compressAvatarFile } from "@/lib/avatar-upload";
import { UserAvatar } from "@/components/UserAvatar";

export interface EditableStaffUser {
  id: string;
  username: string;
  fullName: string;
  title?: string | null;
  subspecialty?: string | null;
  phone?: string | null;
  email?: string | null;
  defaultDoctorRole?: DoctorCaseRole | null;
  avatarColor?: string | null;
  avatarUrl?: string | null;
}

export function AdminEditUserModal({
  user,
  onClose,
  onSaved,
}: {
  user: EditableStaffUser | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState("");
  const [title, setTitle] = useState("");
  const [subspecialty, setSubspecialty] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [defaultDoctorRole, setDefaultDoctorRole] = useState<DoctorCaseRole | "">("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || "");
    setTitle(user.title || "");
    setSubspecialty(user.subspecialty || "");
    setPhone(user.phone || "");
    setEmail(user.email || "");
    setDefaultDoctorRole(user.defaultDoctorRole || "");
    setAvatarUrl(user.avatarUrl || null);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [user, onClose]);

  if (!user) return null;

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProcessingPhoto(true);
    try {
      const compressed = await compressAvatarFile(file);
      setAvatarUrl(compressed);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not read image.");
    } finally {
      setProcessingPhoto(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (fullName.trim().length < 2) {
      toast.error("Full name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          title: title.trim() || null,
          subspecialty: subspecialty.trim() || null,
          phone: phone.trim() || null,
          email: email.trim() || null,
          defaultDoctorRole: defaultDoctorRole || null,
          avatarUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update staff profile.");
        return;
      }
      toast.success(`Updated profile for "${fullName.trim()}".`);
      onSaved();
      onClose();
    } catch {
      toast.error("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Edit Staff Profile
            </h2>
            <p className="text-xs text-slate-500 font-mono">@{user.username}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Avatar Upload Row */}
          <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
            <div className="relative shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                onChange={handlePhotoSelected}
                className="hidden"
              />
              <UserAvatar
                fullName={fullName || user.fullName}
                username={user.username}
                avatarUrl={avatarUrl}
                avatarColor={user.avatarColor}
                className="w-16 h-16 rounded-2xl text-xl ring-2 ring-slate-200"
              />
              <button
                type="button"
                disabled={processingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#16325c] hover:bg-[#1d4278] text-white ring-2 ring-white flex items-center justify-center shadow-sm cursor-pointer"
                title="Upload photo"
              >
                {processingPhoto ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                Staff Profile Photo
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={processingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {avatarUrl ? "Change Photo" : "Upload Photo"}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Clinical Title / Rank
              </label>
              <select
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
              >
                <option value="">Not specified</option>
                {DOCTOR_TITLE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Subspecialty
              </label>
              <select
                value={subspecialty}
                onChange={(e) => setSubspecialty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
              >
                <option value="">Not specified</option>
                {ORTHOPEDIC_SUBSPECIALTY_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Phone / WhatsApp
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+20 1X XXXX XXXX"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="doctor@hospital.org"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Default Surgical Role
              </label>
              <select
                value={defaultDoctorRole}
                onChange={(e) =>
                  setDefaultDoctorRole(e.target.value as DoctorCaseRole | "")
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
              >
                <option value="">No default</option>
                {DOCTOR_CASE_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || processingPhoto}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16325c] hover:bg-[#1d4278] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
