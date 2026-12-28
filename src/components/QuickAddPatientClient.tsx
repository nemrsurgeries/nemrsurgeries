"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Lock, Save } from "lucide-react";
import { toast } from "sonner";
import type { DoctorCaseRole } from "@/db/schema";
import {
  AnesthetistNameField,
  DemographicsFields,
  FormSection,
  FractureFields,
  firstErrorSectionId,
  todayIso,
  validatePatientBasics,
  type DemographicsErrors,
  type DemographicsValues,
  type FractureValues,
} from "@/components/PatientFormSections";

type QuickAddValues = DemographicsValues &
  FractureValues & { anesthetistName: string };

const EMPTY: QuickAddValues = {
  patientName: "",
  age: "",
  phoneNo: "",
  limbDominance: "",
  dateOfAdmission: "",
  mrnId: "",
  doctorRole: "",
  doctorRoleOther: "",
  fractureDescription: "",
  dateOfFracture: "",
  relevantMedicalHistory: "",
  pastSurgicalHistory: "",
  anesthetistName: "",
};

const LATER_SECTIONS = [
  "3. Trauma & DM",
  "4. Labs & Imaging",
  "5. Clearance & Funding",
  "6. Case Summary",
];

/**
 * New Patient page: the first two sections of the patient profile form plus
 * the anesthetist's name (same components as the edit page). Creating the patient opens the full
 * profile, where the remaining sections are filled in as results arrive.
 */
export function QuickAddPatientClient({
  hospitalId,
  hospitalSlug,
  hospitalName,
  defaultDoctorRole = "",
}: {
  hospitalId: string;
  hospitalSlug: string;
  hospitalName: string;
  defaultDoctorRole?: DoctorCaseRole | "";
}) {
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<QuickAddValues>(() => ({
    ...EMPTY,
    doctorRole: defaultDoctorRole,
  }));
  const [errors, setErrors] = useState<DemographicsErrors>({});
  const [saving, setSaving] = useState(false);

  // Default admission date to today (on the client, so it uses local time).
  useEffect(() => {
    setValues((prev) =>
      prev.dateOfAdmission ? prev : { ...prev, dateOfAdmission: todayIso() }
    );
  }, []);

  function setField<K extends keyof QuickAddValues>(
    key: K,
    value: QuickAddValues[K]
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (key in errors) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const nextErrors = validatePatientBasics(values);
    setErrors(nextErrors);
    const errorSection = firstErrorSectionId(nextErrors);
    if (errorSection) {
      toast.error("Please fix the highlighted fields");
      if (nextErrors.patientName) {
        nameRef.current?.focus();
      } else {
        document
          .getElementById(errorSection)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/hospitals/${hospitalId}/patients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientName: values.patientName.trim(),
          age: values.age.trim() ? Number(values.age) : null,
          phoneNo: values.phoneNo.trim() || null,
          limbDominance: values.limbDominance || null,
          dateOfAdmission: values.dateOfAdmission || null,
          mrnId: values.mrnId.trim() || null,
          doctorRole: values.doctorRole,
          doctorRoleOther:
            values.doctorRole === "OTHER" ? values.doctorRoleOther.trim() : null,
          fractureDescription: values.fractureDescription.trim() || null,
          dateOfFracture: values.dateOfFracture || null,
          relevantMedicalHistory: values.relevantMedicalHistory.trim() || null,
          pastSurgicalHistory: values.pastSurgicalHistory.trim() || null,
          anesthetistName: values.anesthetistName.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create patient");
      toast.success(
        data.googleDriveSynced
          ? "Patient created & synced to Google Drive."
          : "Patient created. Continue with investigations below."
      );
      router.push(
        `/hospitals/${hospitalSlug}/patients/${data.patient.slug || data.patient.id}`
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create patient");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6 pb-24">
      {/* Top Bar (same as the profile page) */}
      <div>
        <Link
          href={`/hospitals/${hospitalSlug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16325c] hover:underline mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to {hospitalName}
        </Link>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          New Patient
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Fill in the basics to create the profile. The remaining sections open
          on the profile as results come in.
        </p>
      </div>

      <FormSection
        id="sec-demographics"
        title="1. Patient Identification & Clinical Demographics"
      >
        <DemographicsFields
          values={values}
          onChange={setField}
          errors={errors}
          nameInputRef={nameRef}
          autoFocusName
          minAdmissionDate={values.dateOfFracture}
        />
      </FormSection>

      <FormSection id="sec-fracture" title="2. Fracture Details & Clinical History">
        <FractureFields
          values={values}
          onChange={setField}
          errors={errors}
          admissionDate={values.dateOfAdmission}
        />
      </FormSection>

      <FormSection id="sec-anesthesia" title="Anesthesia (Optional)">
        <AnesthetistNameField
          value={values.anesthetistName}
          onChange={(value) => setField("anesthetistName", value)}
        />
      </FormSection>

      {/* Sections that unlock after the profile exists */}
      <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          {LATER_SECTIONS.map((label) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-500"
            >
              <Lock className="w-3 h-3" /> {label}
            </span>
          ))}
        </div>
        <p className="text-xs text-slate-500 mt-2">
          Trauma screen, labs &amp; imaging uploads, anesthetic clearance, funding
          and the case summary are filled in on the patient&apos;s profile after you
          create it.
        </p>
      </div>

      {/* Sticky Bottom Action Bar (same as the profile page) */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 shadow-lg no-print">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <Link
            href={`/hospitals/${hospitalSlug}`}
            className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition"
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
                <Save className="w-4 h-4" /> Create Profile
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
