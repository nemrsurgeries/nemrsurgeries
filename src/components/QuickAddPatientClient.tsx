"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { DoctorCaseRole, LimbDominance } from "@/db/schema";
import { DOCTOR_CASE_ROLE_OPTIONS } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { SegmentedControl } from "@/components/SegmentedControl";

function todayIso() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const INPUT =
  "w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]";
const LABEL = "block text-xs font-semibold text-slate-700 mb-1";

type FieldErrors = Partial<Record<"patientName" | "doctorRole" | "doctorRoleOther", string>>;

export function QuickAddPatientClient({
  hospitalId,
  hospitalName,
}: {
  hospitalId: string;
  hospitalName: string;
}) {
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);

  const [patientName, setPatientName] = useState("");
  const [age, setAge] = useState("");
  const [limbDominance, setLimbDominance] = useState<LimbDominance | "">("");
  const [mrnId, setMrnId] = useState("");
  const [fractureDescription, setFractureDescription] = useState("");
  const [dateOfFracture, setDateOfFracture] = useState("");
  const [dateOfAdmission, setDateOfAdmission] = useState("");
  const [doctorRole, setDoctorRole] = useState<DoctorCaseRole | "">("");
  const [doctorRoleOther, setDoctorRoleOther] = useState("");

  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  // Default admission date to today (set on the client so it uses local time).
  useEffect(() => {
    setDateOfAdmission((prev) => prev || todayIso());
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const nextErrors: FieldErrors = {};
    if (!patientName.trim()) nextErrors.patientName = "Enter the patient's name.";
    if (!doctorRole) nextErrors.doctorRole = "Select your role in this case.";
    if (doctorRole === "OTHER" && !doctorRoleOther.trim()) {
      nextErrors.doctorRoleOther = "Specify your role.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.patientName) nameRef.current?.focus();
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/hospitals/${hospitalId}/patients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientName: patientName.trim(),
          age: age.trim() ? Number(age) : null,
          limbDominance: limbDominance || null,
          mrnId: mrnId.trim() || null,
          fractureDescription: fractureDescription.trim() || null,
          dateOfFracture: dateOfFracture || null,
          dateOfAdmission: dateOfAdmission || null,
          doctorRole,
          doctorRoleOther: doctorRole === "OTHER" ? doctorRoleOther.trim() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create patient");
      toast.success("Patient created. Add investigations as they come in.");
      router.push(`/hospitals/${hospitalId}/patients/${data.patient.id}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create patient");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-2xl mx-auto space-y-5">
      <div>
        <Link
          href={`/hospitals/${hospitalId}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16325c] hover:underline mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to {hospitalName}
        </Link>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          New Patient
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Start with the basics. Labs, imaging, anesthesia and funding can be
          added on the patient&apos;s profile as results come in.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
        {/* Identity */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-4">
          <div className="col-span-2 sm:col-span-4">
            <label htmlFor="qa-name" className={LABEL}>
              Patient name <span className="text-red-600">*</span>
            </label>
            <input
              id="qa-name"
              ref={nameRef}
              type="text"
              autoFocus
              value={patientName}
              onChange={(e) => {
                setPatientName(e.target.value);
                if (errors.patientName) setErrors((p) => ({ ...p, patientName: undefined }));
              }}
              placeholder="Full patient name"
              aria-invalid={Boolean(errors.patientName)}
              className={`${INPUT} ${errors.patientName ? "border-red-500 ring-1 ring-red-500" : ""}`}
            />
            {errors.patientName && (
              <p className="text-xs text-red-600 mt-1">{errors.patientName}</p>
            )}
          </div>
          <div className="col-span-1 sm:col-span-2">
            <label htmlFor="qa-age" className={LABEL}>
              Age (yrs)
            </label>
            <input
              id="qa-age"
              type="number"
              inputMode="numeric"
              min={0}
              max={150}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="e.g. 54"
              className={INPUT}
            />
          </div>

          <div className="col-span-1 sm:col-span-3">
            <span className={LABEL}>Side</span>
            <SegmentedControl
              ariaLabel="Side"
              size="md"
              className="w-full"
              value={limbDominance}
              onChange={setLimbDominance}
              options={[
                { value: "RIGHT", label: "Right" },
                { value: "LEFT", label: "Left" },
              ]}
            />
          </div>
          <div className="col-span-2 sm:col-span-3">
            <label htmlFor="qa-mrn" className={LABEL}>
              MRN / ID
            </label>
            <input
              id="qa-mrn"
              type="text"
              value={mrnId}
              onChange={(e) => setMrnId(e.target.value)}
              placeholder="Medical record number"
              className={INPUT}
            />
          </div>
        </div>

        {/* Fracture */}
        <div className="grid grid-cols-1 sm:grid-cols-6 gap-4 pt-4 border-t border-slate-100">
          <div className="sm:col-span-6">
            <label htmlFor="qa-fracture" className={LABEL}>
              Fracture description
            </label>
            <textarea
              id="qa-fracture"
              rows={2}
              value={fractureDescription}
              onChange={(e) => setFractureDescription(e.target.value)}
              placeholder="e.g. Closed displaced intertrochanteric fracture right femur (AO 31-A2)"
              className={INPUT}
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="qa-fracture-date" className={LABEL}>
              Date of fracture
            </label>
            <input
              id="qa-fracture-date"
              type="date"
              value={dateOfFracture}
              onChange={(e) => setDateOfFracture(e.target.value)}
              className={INPUT}
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="qa-admission" className={LABEL}>
              Date of admission
            </label>
            <input
              id="qa-admission"
              type="date"
              value={dateOfAdmission}
              onChange={(e) => setDateOfAdmission(e.target.value)}
              className={INPUT}
            />
          </div>
        </div>

        {/* Role */}
        <div className="grid grid-cols-1 sm:grid-cols-6 gap-4 pt-4 border-t border-slate-100">
          <div className="sm:col-span-3">
            <span className={LABEL}>
              Your role in this case <span className="text-red-600">*</span>
            </span>
            <div
              className={
                errors.doctorRole ? "rounded-lg ring-1 ring-red-500" : undefined
              }
            >
              <CustomSelect
                value={doctorRole}
                onChange={(v) => {
                  setDoctorRole(v as DoctorCaseRole);
                  setErrors((p) => ({ ...p, doctorRole: undefined }));
                }}
                placeholder="Select your role..."
                options={DOCTOR_CASE_ROLE_OPTIONS}
              />
            </div>
            {errors.doctorRole && (
              <p className="text-xs text-red-600 mt-1">{errors.doctorRole}</p>
            )}
          </div>
          {doctorRole === "OTHER" && (
            <div className="sm:col-span-3">
              <label htmlFor="qa-role-other" className={LABEL}>
                Specify role <span className="text-red-600">*</span>
              </label>
              <input
                id="qa-role-other"
                type="text"
                value={doctorRoleOther}
                onChange={(e) => {
                  setDoctorRoleOther(e.target.value);
                  setErrors((p) => ({ ...p, doctorRoleOther: undefined }));
                }}
                placeholder="e.g. Trauma team lead"
                aria-invalid={Boolean(errors.doctorRoleOther)}
                className={`${INPUT} ${errors.doctorRoleOther ? "border-red-500 ring-1 ring-red-500" : ""}`}
              />
              {errors.doctorRoleOther && (
                <p className="text-xs text-red-600 mt-1">{errors.doctorRoleOther}</p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
        <Link
          href={`/hospitals/${hospitalId}`}
          className="text-center px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-sm font-semibold shadow-sm transition disabled:opacity-60 cursor-pointer"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Creating...
            </>
          ) : (
            <>
              Create &amp; continue <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
