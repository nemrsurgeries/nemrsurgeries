"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";
import type { DoctorCaseRole } from "@/db/schema";
import { DOCTOR_CASE_ROLE_OPTIONS } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { SegmentedControl } from "@/components/SegmentedControl";
import type { PatientFormData } from "@/components/PatientFormClient";

/**
 * Building blocks shared by the New Patient page and the patient profile
 * form, so both render identical sections, labels and controls.
 */

export const INPUT_CLASS =
  "w-full min-w-0 max-w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]";
const INVALID_CLASS = "border-red-500 ring-1 ring-red-500";
const LABEL_CLASS = "block text-xs font-semibold text-slate-700 mb-1";

export function FormSection({
  id,
  title,
  children,
  bodyClassName = "p-5",
}: {
  id?: string;
  title: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-32 bg-white rounded-2xl border border-slate-200 shadow-xs"
    >
      <div className="bg-[#16325c]/5 border-b border-slate-200 px-5 py-3 rounded-t-2xl">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[#16325c]">
          {title}
        </h2>
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red-600 mt-1">{message}</p>;
}

export type DemographicsValues = Pick<
  PatientFormData,
  | "patientName"
  | "age"
  | "phoneNo"
  | "limbDominance"
  | "dateOfAdmission"
  | "mrnId"
  | "doctorRole"
  | "doctorRoleOther"
>;

export type DemographicsErrors = Partial<
  Record<
    | "patientName"
    | "doctorRole"
    | "doctorRoleOther"
    | "dateOfAdmission"
    | "dateOfFracture",
    string
  >
>;

/** Today's date as YYYY-MM-DD in the user's local time zone. */
export function todayIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/**
 * Today's date, set after mount so server and client render the same
 * markup (the server may be in a different time zone).
 */
function useTodayIso(): string {
  const [today, setToday] = useState("");
  useEffect(() => setToday(todayIso()), []);
  return today;
}

/**
 * Required-field and date checks shared by the New Patient page and the
 * patient profile. Dates are YYYY-MM-DD strings, so they compare as text.
 */
export function validatePatientBasics(
  values: DemographicsValues & Pick<PatientFormData, "dateOfFracture">
): DemographicsErrors {
  const errors: DemographicsErrors = {};
  const today = todayIso();

  if (!values.patientName.trim()) errors.patientName = "Enter the patient's name.";
  if (!values.doctorRole) errors.doctorRole = "Select your role in this case.";
  if (values.doctorRole === "OTHER" && !values.doctorRoleOther.trim()) {
    errors.doctorRoleOther = "Specify your role.";
  }

  if (values.dateOfAdmission && values.dateOfAdmission > today) {
    errors.dateOfAdmission = "Admission date can't be in the future.";
  }
  if (values.dateOfFracture) {
    if (values.dateOfFracture > today) {
      errors.dateOfFracture = "Fracture date can't be in the future.";
    } else if (
      values.dateOfAdmission &&
      values.dateOfFracture > values.dateOfAdmission
    ) {
      errors.dateOfFracture = "Fracture date can't be after the admission date.";
    }
  }
  return errors;
}

/** Id of the form section holding the first error, for scrolling to it. */
export function firstErrorSectionId(errors: DemographicsErrors): string | null {
  const keys = Object.keys(errors).filter(
    (k) => errors[k as keyof DemographicsErrors]
  );
  if (keys.length === 0) return null;
  return keys.every((k) => k === "dateOfFracture")
    ? "sec-fracture"
    : "sec-demographics";
}

export function DemographicsFields({
  values,
  onChange,
  errors = {},
  nameInputRef,
  autoFocusName = false,
  minAdmissionDate,
}: {
  values: DemographicsValues;
  onChange: (
    key: keyof DemographicsValues,
    value: DemographicsValues[keyof DemographicsValues]
  ) => void;
  errors?: DemographicsErrors;
  nameInputRef?: RefObject<HTMLInputElement | null>;
  autoFocusName?: boolean;
  /** Earliest allowed admission date (the fracture date, if known). */
  minAdmissionDate?: string;
}) {
  const today = useTodayIso();
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
      <div className="col-span-2 lg:col-span-1">
        <label htmlFor="pf-name" className={LABEL_CLASS}>
          Patient Name <span className="text-red-600">*</span>
        </label>
        <input
          id="pf-name"
          ref={nameInputRef}
          type="text"
          required
          autoFocus={autoFocusName}
          value={values.patientName}
          onChange={(e) => onChange("patientName", e.target.value)}
          placeholder="Full patient name"
          aria-invalid={Boolean(errors.patientName)}
          className={`${INPUT_CLASS} ${errors.patientName ? INVALID_CLASS : ""}`}
        />
        <FieldError message={errors.patientName} />
      </div>

      <div className="col-span-1 min-w-0">
        <label htmlFor="pf-age" className={LABEL_CLASS}>
          Age (Yrs)
        </label>
        <input
          id="pf-age"
          type="number"
          inputMode="numeric"
          min={0}
          max={150}
          value={values.age}
          onChange={(e) => onChange("age", e.target.value)}
          placeholder="e.g. 54"
          className={INPUT_CLASS}
        />
      </div>

      <div className="col-span-1 min-w-0">
        <label htmlFor="pf-phone" className={LABEL_CLASS}>
          Phone No
        </label>
        <input
          id="pf-phone"
          type="tel"
          value={values.phoneNo}
          onChange={(e) => onChange("phoneNo", e.target.value)}
          placeholder="01xxxxxxxxx"
          className={INPUT_CLASS}
        />
      </div>

      <div className="col-span-2 sm:col-span-1">
        <span className={LABEL_CLASS}>Limb / Dominance</span>
        <SegmentedControl
          ariaLabel="Limb / Dominance"
          size="md"
          className="w-full"
          value={values.limbDominance}
          onChange={(v) => onChange("limbDominance", v)}
          options={[
            { value: "RIGHT", label: "Right" },
            { value: "LEFT", label: "Left" },
          ]}
        />
      </div>

      <div className="col-span-2 sm:col-span-1 min-w-0">
        <label htmlFor="pf-admission" className={LABEL_CLASS}>
          Date of Admission
        </label>
        <input
          id="pf-admission"
          type="date"
          min={minAdmissionDate || undefined}
          max={today || undefined}
          value={values.dateOfAdmission}
          onChange={(e) => onChange("dateOfAdmission", e.target.value)}
          aria-invalid={Boolean(errors.dateOfAdmission)}
          className={`${INPUT_CLASS} ${errors.dateOfAdmission ? INVALID_CLASS : ""}`}
        />
        <FieldError message={errors.dateOfAdmission} />
      </div>

      <div className="col-span-2 sm:col-span-1 min-w-0">
        <label htmlFor="pf-mrn" className={LABEL_CLASS}>
          MRN / ID
        </label>
        <input
          id="pf-mrn"
          type="text"
          value={values.mrnId}
          onChange={(e) => onChange("mrnId", e.target.value)}
          placeholder="Medical Record Number"
          className={INPUT_CLASS}
        />
      </div>

      <div className="col-span-2 sm:col-span-1">
        <span className={LABEL_CLASS}>
          Doctor&apos;s Role in Case <span className="text-red-600">*</span>
        </span>
        <div
          className={errors.doctorRole ? "rounded-lg ring-1 ring-red-500" : undefined}
        >
          <CustomSelect
            value={values.doctorRole}
            onChange={(v) => onChange("doctorRole", v as DoctorCaseRole)}
            placeholder="Select your role..."
            options={DOCTOR_CASE_ROLE_OPTIONS}
          />
        </div>
        <FieldError message={errors.doctorRole} />
      </div>

      {values.doctorRole === "OTHER" && (
        <div className="col-span-2">
          <label htmlFor="pf-role-other" className={LABEL_CLASS}>
            Specify Role <span className="text-red-600">*</span>
          </label>
          <input
            id="pf-role-other"
            type="text"
            value={values.doctorRoleOther}
            onChange={(e) => onChange("doctorRoleOther", e.target.value)}
            placeholder="e.g. Trauma Team Lead, On-Call Senior..."
            aria-invalid={Boolean(errors.doctorRoleOther)}
            className={`${INPUT_CLASS} ${errors.doctorRoleOther ? INVALID_CLASS : ""}`}
          />
          <FieldError message={errors.doctorRoleOther} />
        </div>
      )}
    </div>
  );
}

export type FractureValues = Pick<
  PatientFormData,
  | "fractureDescription"
  | "dateOfFracture"
  | "relevantMedicalHistory"
  | "pastSurgicalHistory"
>;

export function FractureFields({
  values,
  onChange,
  errors = {},
  admissionDate,
}: {
  values: FractureValues;
  onChange: (
    key: keyof FractureValues,
    value: FractureValues[keyof FractureValues]
  ) => void;
  errors?: DemographicsErrors;
  /** The fracture can't be after admission, so this caps the picker. */
  admissionDate?: string;
}) {
  const today = useTodayIso();
  const maxFractureDate =
    admissionDate && (!today || admissionDate < today) ? admissionDate : today;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-4">
        <div>
          <label htmlFor="pf-fracture" className={LABEL_CLASS}>
            Fracture Description &amp; Classification
          </label>
          <textarea
            id="pf-fracture"
            rows={3}
            value={values.fractureDescription}
            onChange={(e) => onChange("fractureDescription", e.target.value)}
            placeholder="e.g. Closed displaced intertrochanteric fracture right femur (AO 31-A2)..."
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="pf-fracture-date" className={LABEL_CLASS}>
            Date of Fracture
          </label>
          <input
            id="pf-fracture-date"
            type="date"
            max={maxFractureDate || undefined}
            value={values.dateOfFracture}
            onChange={(e) => onChange("dateOfFracture", e.target.value)}
            aria-invalid={Boolean(errors.dateOfFracture)}
            className={`${INPUT_CLASS} ${errors.dateOfFracture ? INVALID_CLASS : ""}`}
          />
          <FieldError message={errors.dateOfFracture} />
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="pf-medical-history" className={LABEL_CLASS}>
            Relevant Medical History
          </label>
          <textarea
            id="pf-medical-history"
            rows={3}
            value={values.relevantMedicalHistory}
            onChange={(e) => onChange("relevantMedicalHistory", e.target.value)}
            placeholder="HTN, IHD, Asthma, Anticoagulants, Allergies..."
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="pf-surgical-history" className={LABEL_CLASS}>
            Past Surgical History
          </label>
          <textarea
            id="pf-surgical-history"
            rows={2}
            value={values.pastSurgicalHistory}
            onChange={(e) => onChange("pastSurgicalHistory", e.target.value)}
            placeholder="Prior surgeries or implants..."
            className={INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  );
}

/** Printed on the paper form next to a blank line for the signature. */
export function AnesthetistNameField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label
        htmlFor="pf-anesthetist"
        className={LABEL_CLASS}
      >
        Anesthetist Name
      </label>
      <input
        id="pf-anesthetist"
        type="text"
        dir="auto"
        maxLength={120}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="e.g. Dr. Ahmed Hassan"
        className={INPUT_CLASS}
      />
    </div>
  );
}
