"use client";

import { useEffect, useState } from "react";
import { Building2, Loader2, Save, X } from "lucide-react";
import { toast } from "sonner";

export interface EditableHospital {
  id: string;
  name: string;
  code: string | null;
  location: string | null;
}

export function AdminEditHospitalModal({
  hospital,
  onClose,
  onSaved,
}: {
  hospital: EditableHospital | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!hospital) return;
    setName(hospital.name || "");
    setCode(hospital.code || "");
    setLocation(hospital.location || "");
  }, [hospital]);

  useEffect(() => {
    if (!hospital) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hospital, onClose]);

  if (!hospital) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!hospital) return;
    if (name.trim().length < 2) {
      toast.error("Hospital name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/hospitals/${hospital.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          code: code.trim() || null,
          location: location.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update hospital.");
        return;
      }
      toast.success(`Hospital "${name.trim()}" updated.`);
      onSaved();
      onClose();
    } catch {
      toast.error("Network error while updating hospital.");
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
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#16325c] flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900">
              Edit Hospital
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Hospital Name *
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Waraaq Hospital"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Short Code (optional)
            </label>
            <input
              type="text"
              maxLength={30}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. WRQ-ORTHO"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Location or Google Maps URL (optional)
            </label>
            <input
              type="text"
              maxLength={500}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Giza, Egypt or https://maps.google.com/..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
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
            disabled={saving}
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
