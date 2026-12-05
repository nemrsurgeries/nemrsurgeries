"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Printer,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AnestheticClearance,
  AttachmentCategory,
  DiabetesStatus,
  DoctorCaseRole,
  EcgStatus,
  FundingStatus,
  LimbDominance,
} from "@/db/schema";
import {
  DOCTOR_CASE_ROLE_OPTIONS,
  FUNDING_OPTIONS,
  VIROLOGY_OPTIONS,
} from "@/lib/constants";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CustomSelect } from "@/components/CustomSelect";
import {
  MediaUploadSection,
  type AttachmentItem,
} from "@/components/MediaUploadSection";

export interface PatientFormData {
  id?: string;
  patientName: string;
  age: string;
  phoneNo: string;
  limbDominance: LimbDominance | "";
  dateOfAdmission: string;
  mrnId: string;
  doctorRole: DoctorCaseRole | "";
  doctorRoleOther: string;

  fractureDescription: string;
  dateOfFracture: string;
  relevantMedicalHistory: string;
  pastSurgicalHistory: string;

  rtaFastScanPerformed: boolean;
  rtaSurgicallyFree: boolean;
  diabetesStatus: DiabetesStatus | "";
  hba1c: string;

  preReductionXrayReviewed: boolean;
  postReductionXrayReviewed: boolean;
  followupXrayReviewed: boolean;
  ctScanEvaluated: boolean;
  virologyChecked: boolean;
  virologyOptions: string[];
  virologyOther: string;
  ecgStatus: EcgStatus;
  echoPerformed: boolean;

  anestheticClearance: AnestheticClearance | "";
  fundingStatus: FundingStatus | "";

  caseSummary: string;

  createdByName?: string;
  updatedByName?: string;
  updatedAt?: string;
}

const EMPTY_FORM: PatientFormData = {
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
  rtaFastScanPerformed: false,
  rtaSurgicallyFree: false,
  diabetesStatus: "",
  hba1c: "",
  preReductionXrayReviewed: false,
  postReductionXrayReviewed: false,
  followupXrayReviewed: false,
  ctScanEvaluated: false,
  virologyChecked: false,
  virologyOptions: [],
  virologyOther: "",
  ecgStatus: "NOT_DONE",
  echoPerformed: false,
  anestheticClearance: "",
  fundingStatus: "",
  caseSummary: "",
};

const EMPTY_PENDING: Record<AttachmentCategory, File[]> = {
  LAB: [],
  PRE_XRAY: [],
  POST_XRAY: [],
  FOLLOWUP_XRAY: [],
  CT_VIDEO: [],
  ECG: [],
  ECHO: [],
};

export function PatientFormClient({
  hospitalId,
  hospitalName,
  initialData,
  initialAttachments = [],
}: {
  hospitalId: string;
  hospitalName: string;
  initialData?: PatientFormData;
  initialAttachments?: AttachmentItem[];
}) {
  const router = useRouter();
  const isEdit = Boolean(initialData?.id);
  const [form, setForm] = useState<PatientFormData>(initialData ?? EMPTY_FORM);
  const [attachments, setAttachments] =
    useState<AttachmentItem[]>(initialAttachments);
  const [pendingByCategory, setPendingByCategory] =
    useState<Record<AttachmentCategory, File[]>>(EMPTY_PENDING);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const savedSnapshotRef = useRef<string>(JSON.stringify(initialData ?? EMPTY_FORM));
  const isDirty = useMemo(
    () => JSON.stringify(form) !== savedSnapshotRef.current,
    [form]
  );

  // Warn before leaving tab with unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  // Keyboard shortcut: Ctrl+S / Cmd+S to save
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!saving) {
          formRef.current?.requestSubmit();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving]);

  const sectionLinks = useMemo(
    () => [
      {
        id: "sec-demographics",
        label: "1. Demographics",
        done: Boolean(form.patientName.trim()),
      },
      {
        id: "sec-fracture",
        label: "2. Fracture",
        done: Boolean(form.fractureDescription.trim()),
      },
      {
        id: "sec-triage",
        label: "3. Trauma & DM",
        done: Boolean(form.diabetesStatus),
      },
      {
        id: "sec-labs",
        label: "4. Labs & Imaging",
        done:
          form.preReductionXrayReviewed &&
          form.virologyChecked &&
          form.ecgStatus !== "NOT_DONE",
      },
      {
        id: "sec-anesthesia",
        label: "5. Anesthesia",
        done:
          form.anestheticClearance === "APPROVED" && Boolean(form.fundingStatus),
      },
      {
        id: "sec-summary",
        label: "6. Summary",
        done: Boolean(form.caseSummary.trim()),
      },
    ],
    [form]
  );

  const ageNumber = form.age.trim() ? Number(form.age) : null;
  const echoMandatory = ageNumber !== null && !Number.isNaN(ageNumber) && ageNumber > 60;

  function setField<K extends keyof PatientFormData>(
    key: K,
    value: PatientFormData[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleVirologyOption(opt: string) {
    setForm((prev) => {
      const exists = prev.virologyOptions.includes(opt);
      return {
        ...prev,
        virologyOptions: exists
          ? prev.virologyOptions.filter((v) => v !== opt)
          : [...prev.virologyOptions, opt],
      };
    });
  }

  function addPendingFiles(category: AttachmentCategory, files: File[]) {
    setPendingByCategory((prev) => ({
      ...prev,
      [category]: [...prev[category], ...files],
    }));
  }

  function removePendingFile(category: AttachmentCategory, index: number) {
    setPendingByCategory((prev) => ({
      ...prev,
      [category]: prev[category].filter((_, i) => i !== index),
    }));
  }

  async function uploadQueuedFiles(patientId: string): Promise<string[]> {
    const failures: string[] = [];
    const queue: Array<{ category: AttachmentCategory; file: File }> = [];
    const categories = Object.keys(pendingByCategory) as AttachmentCategory[];
    for (const category of categories) {
      for (const file of pendingByCategory[category]) {
        queue.push({ category, file });
      }
    }

    const CONCURRENCY = 3;
    for (let i = 0; i < queue.length; i += CONCURRENCY) {
      const batch = queue.slice(i, i + CONCURRENCY);
      await Promise.all(
        batch.map(async ({ category, file }) => {
          try {
            const initRes = await fetch(
              `/api/hospitals/${hospitalId}/patients/${patientId}/attachments`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  category,
                  fileName: file.name,
                  mimeType: file.type || "application/octet-stream",
                  sizeBytes: file.size,
                }),
              }
            );
            if (!initRes.ok) {
              failures.push(file.name);
              return;
            }
            const initData = await initRes.json();
            let uploadRes: Response;
            if (
              initData.uploadType === "cloudinary_form" &&
              initData.formFields
            ) {
              const fd = new FormData();
              for (const [k, v] of Object.entries(
                initData.formFields as Record<string, string>
              )) {
                fd.append(k, v);
              }
              fd.append("file", file);
              uploadRes = await fetch(initData.uploadUrl, {
                method: "POST",
                body: fd,
              });
            } else {
              uploadRes = await fetch(initData.uploadUrl, {
                method: "PUT",
                headers: {
                  "Content-Type": file.type || "application/octet-stream",
                },
                body: file,
              });
            }
            if (!uploadRes.ok) {
              failures.push(file.name);
            }
          } catch {
            failures.push(file.name);
          }
        })
      );
    }
    return failures;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.doctorRole) {
      setError("Please select your role in this patient's case.");
      toast.error("Please select your role in this case");
      return;
    }
    if (form.doctorRole === "OTHER" && !form.doctorRoleOther.trim()) {
      setError("Please specify your role in this patient's case.");
      toast.error("Please specify your custom role");
      return;
    }
    setSaving(true);
    setError(null);
    setSavedNotice(null);

    try {
      const payload = {
        patientName: form.patientName,
        age: form.age.trim() ? Number(form.age) : null,
        phoneNo: form.phoneNo || null,
        limbDominance: form.limbDominance || null,
        dateOfAdmission: form.dateOfAdmission || null,
        mrnId: form.mrnId || null,
        doctorRole: form.doctorRole || null,
        doctorRoleOther:
          form.doctorRole === "OTHER" ? form.doctorRoleOther.trim() || null : null,

        fractureDescription: form.fractureDescription || null,
        dateOfFracture: form.dateOfFracture || null,
        relevantMedicalHistory: form.relevantMedicalHistory || null,
        pastSurgicalHistory: form.pastSurgicalHistory || null,

        rtaFastScanPerformed: form.rtaFastScanPerformed,
        rtaSurgicallyFree: form.rtaSurgicallyFree,
        diabetesStatus: form.diabetesStatus || null,
        hba1c: form.diabetesStatus === "DIABETIC" ? form.hba1c || null : null,

        preReductionXrayReviewed: form.preReductionXrayReviewed,
        postReductionXrayReviewed: form.postReductionXrayReviewed,
        followupXrayReviewed: form.followupXrayReviewed,
        ctScanEvaluated: form.ctScanEvaluated,
        virologyChecked: form.virologyChecked,
        virologyOptions: form.virologyChecked ? form.virologyOptions : [],
        virologyOther:
          form.virologyChecked && form.virologyOptions.includes("Others")
            ? form.virologyOther || null
            : null,
        ecgStatus: form.ecgStatus,
        echoPerformed: form.echoPerformed,

        anestheticClearance: form.anestheticClearance || null,
        fundingStatus: form.fundingStatus || null,
        caseSummary: form.caseSummary || null,
      };

      if (isEdit && form.id) {
        const res = await fetch(
          `/api/hospitals/${hospitalId}/patients/${form.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save changes");
        savedSnapshotRef.current = JSON.stringify(form);
        setSavedNotice("Patient profile updated successfully.");
        toast.success("Patient profile updated");
        router.refresh();
      } else {
        const res = await fetch(`/api/hospitals/${hospitalId}/patients`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create patient");

        const newId = data.patient.id as string;
        const failedFiles = await uploadQueuedFiles(newId);
        if (failedFiles.length > 0) {
          toast.warning(
            `Patient created, but ${failedFiles.length} file(s) need re-upload`
          );
        } else {
          toast.success("Patient profile created");
        }
        savedSnapshotRef.current = JSON.stringify(form);
        router.push(`/hospitals/${hospitalId}/patients/${newId}`);
        router.refresh();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Save failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!form.id) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/hospitals/${hospitalId}/patients/${form.id}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        toast.success(`Deleted "${form.patientName}"`);
        router.push(`/hospitals/${hospitalId}`);
        router.refresh();
      } else {
        toast.error("Failed to delete patient profile.");
      }
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
    }
  }

  function hasFilesFor(category: AttachmentCategory) {
    return (
      attachments.some((a) => a.category === category) ||
      pendingByCategory[category].length > 0
    );
  }

  function renderAttachmentsFor(category: AttachmentCategory) {
    return (
      <MediaUploadSection
        category={category}
        patientId={form.id}
        hospitalId={hospitalId}
        attachments={attachments.filter((a) => a.category === category)}
        pendingFiles={pendingByCategory[category]}
        onAddPendingFiles={addPendingFiles}
        onRemovePendingFile={removePendingFile}
        onUploaded={(att) => setAttachments((prev) => [att, ...prev])}
        onDeleted={(id) =>
          setAttachments((prev) => prev.filter((a) => a.id !== id))
        }
      />
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-6 pb-24">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            href={`/hospitals/${hospitalId}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16325c] hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to {hospitalName}
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {isEdit ? form.patientName : "New Patient"}
            </h1>
            {isEdit && form.mrnId && (
              <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                MRN: {form.mrnId}
              </span>
            )}
          </div>
          {isEdit && form.createdByName && (
            <p className="text-xs text-slate-500 mt-0.5">
              Created by {form.createdByName}
              {form.updatedByName ? ` • Updated by ${form.updatedByName}` : ""}
            </p>
          )}
        </div>

        {isEdit && (
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Link
              href={`/hospitals/${hospitalId}/patients/${form.id}/print`}
              target="_blank"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition"
              title="Open Official A4 Paper Form PDF with Clickable Media Links"
            >
              <Printer className="w-4 h-4" /> Paper PDF
            </Link>
            <button
              type="button"
              onClick={() => setDeleteDialogOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}
      {savedNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {savedNotice}
        </div>
      )}

      {/* Clean Sticky Section Jump-Nav */}
      <nav
        aria-label="Form sections"
        className="sticky top-16 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2 bg-[#f4f7fb]/90 backdrop-blur-md no-print"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {sectionLinks.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap bg-white border border-slate-200 text-slate-700 hover:border-[#16325c] hover:text-[#16325c] transition shrink-0 shadow-2xs"
              >
                {sec.done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                )}
                {sec.label}
              </a>
            ))}
          </div>
          <span className="hidden lg:inline-flex items-center text-[11px] font-mono text-slate-500 shrink-0">
            {sectionLinks.filter((s) => s.done).length}/{sectionLinks.length}
          </span>
        </div>
      </nav>

      {/* SECTION 1: PATIENT IDENTIFICATION & CLINICAL DEMOGRAPHICS */}
      <section
        id="sec-demographics"
        className="scroll-mt-32 bg-white rounded-2xl border border-slate-200 shadow-xs"
      >
        <div className="bg-[#16325c]/5 border-b border-slate-200 px-5 py-3 rounded-t-2xl">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#16325c]">
            1. Patient Identification & Clinical Demographics
          </h2>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Patient Name *
            </label>
            <input
              type="text"
              required
              value={form.patientName}
              onChange={(e) => setField("patientName", e.target.value)}
              placeholder="Full patient name"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Age (Yrs)
            </label>
            <input
              type="number"
              min={0}
              max={150}
              value={form.age}
              onChange={(e) => setField("age", e.target.value)}
              placeholder="e.g. 54"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Phone No
            </label>
            <input
              type="tel"
              value={form.phoneNo}
              onChange={(e) => setField("phoneNo", e.target.value)}
              placeholder="01xxxxxxxxx"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Limb / Dominance
            </label>
            <div className="flex gap-3 pt-1">
              {(["RIGHT", "LEFT"] as const).map((side) => (
                <label
                  key={side}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-sm font-medium cursor-pointer transition ${
                    form.limbDominance === side
                      ? "border-[#16325c] bg-sky-50 text-[#16325c]"
                      : "border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="limbDominance"
                    checked={form.limbDominance === side}
                    onChange={() => setField("limbDominance", side)}
                    className="accent-[#16325c]"
                  />
                  {side === "RIGHT" ? "Right" : "Left"}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Date of Admission
            </label>
            <input
              type="date"
              value={form.dateOfAdmission}
              onChange={(e) => setField("dateOfAdmission", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              MRN / ID
            </label>
            <input
              type="text"
              value={form.mrnId}
              onChange={(e) => setField("mrnId", e.target.value)}
              placeholder="Medical Record Number"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Doctor&apos;s Role in Case *
            </label>
            <CustomSelect
              value={form.doctorRole}
              onChange={(v) => setField("doctorRole", v as DoctorCaseRole)}
              placeholder="Select your role..."
              options={DOCTOR_CASE_ROLE_OPTIONS}
            />
          </div>

          {form.doctorRole === "OTHER" && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Specify Role *
              </label>
              <input
                type="text"
                required
                value={form.doctorRoleOther}
                onChange={(e) => setField("doctorRoleOther", e.target.value)}
                placeholder="e.g. Trauma Team Lead, On-Call Senior..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
              />
            </div>
          )}
        </div>
      </section>

      {/* SECTION 2: FRACTURE DETAILS & CLINICAL HISTORY */}
      <section
        id="sec-fracture"
        className="scroll-mt-32 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div className="bg-[#16325c]/5 border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#16325c]">
            2. Fracture Details & Clinical History
          </h2>
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fracture Description & Classification
            </label>
            <textarea
              rows={3}
              value={form.fractureDescription}
              onChange={(e) => setField("fractureDescription", e.target.value)}
              placeholder="e.g. Closed displaced intertrochanteric fracture right femur (AO 31-A2)..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Relevant Medical History
            </label>
            <textarea
              rows={3}
              value={form.relevantMedicalHistory}
              onChange={(e) => setField("relevantMedicalHistory", e.target.value)}
              placeholder="HTN, IHD, Asthma, Anticoagulants, Allergies..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Date of Fracture
            </label>
            <input
              type="date"
              value={form.dateOfFracture}
              onChange={(e) => setField("dateOfFracture", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Past Surgical History
            </label>
            <textarea
              rows={2}
              value={form.pastSurgicalHistory}
              onChange={(e) => setField("pastSurgicalHistory", e.target.value)}
              placeholder="Prior surgeries or implants..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
            />
          </div>
        </div>
      </section>

      {/* SECTION 3: TRAUMA TRIAGE & COMORBIDITY SCREEN */}
      <section
        id="sec-triage"
        className="scroll-mt-32 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div className="bg-[#16325c]/5 border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#16325c]">
            3. Trauma Triage & Comorbidity Screen
          </h2>
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-slate-800">
              Road Traffic Accident (RTA) Screen
            </div>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.rtaFastScanPerformed}
                onChange={(e) =>
                  setField("rtaFastScanPerformed", e.target.checked)
                }
                className="w-4 h-4 accent-[#16325c]"
              />
              FAST Scan Performed
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.rtaSurgicallyFree}
                onChange={(e) => setField("rtaSurgicallyFree", e.target.checked)}
                className="w-4 h-4 accent-[#16325c]"
              />
              Surgically Free of Abd / Chest Trauma
            </label>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-800">
              Diabetes Mellitus Status
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="diabetesStatus"
                  checked={form.diabetesStatus === "NON_DIABETIC"}
                  onChange={() => setField("diabetesStatus", "NON_DIABETIC")}
                  className="accent-[#16325c]"
                />
                Non-Diabetic
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="diabetesStatus"
                  checked={form.diabetesStatus === "DIABETIC"}
                  onChange={() => setField("diabetesStatus", "DIABETIC")}
                  className="accent-[#16325c]"
                />
                Diabetic
              </label>
              {form.diabetesStatus === "DIABETIC" && (
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    HbA1c:
                  </label>
                  <input
                    type="text"
                    value={form.hba1c}
                    onChange={(e) => setField("hba1c", e.target.value)}
                    placeholder="e.g. 7.2"
                    className="w-20 px-2.5 py-1 rounded-lg border border-slate-300 text-sm"
                  />
                  <span className="text-xs text-slate-500">%</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: PREOPERATIVE INVESTIGATIONS & LABORATORY RESULTS */}
      <section
        id="sec-labs"
        className="scroll-mt-32 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div className="bg-[#16325c]/5 border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#16325c]">
            4. Preoperative Investigations & Laboratory Results
          </h2>
        </div>

        <div className="p-5 space-y-6">
          {/* 4A. Laboratory Profile */}
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              A. Laboratory Profile (Upload Images or PDFs)
            </h3>
            {renderAttachmentsFor("LAB")}
          </div>

          <hr className="border-slate-200" />

          {/* 4B. Radiological & Imaging Profile + Virology */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              B. Radiological & Imaging Profile
            </h3>

            {/* Pre-Reduction X-Ray */}
            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/40">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.preReductionXrayReviewed}
                  onChange={(e) =>
                    setField("preReductionXrayReviewed", e.target.checked)
                  }
                  className="w-4 h-4 accent-[#16325c]"
                />
                Pre-Reduction X-Ray Reviewed
              </label>
              {(form.preReductionXrayReviewed || hasFilesFor("PRE_XRAY")) &&
                renderAttachmentsFor("PRE_XRAY")}
            </div>

            {/* Post-Reduction X-Ray */}
            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/40">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.postReductionXrayReviewed}
                  onChange={(e) =>
                    setField("postReductionXrayReviewed", e.target.checked)
                  }
                  className="w-4 h-4 accent-[#16325c]"
                />
                Post-Reduction X-Ray Reviewed
              </label>
              {(form.postReductionXrayReviewed || hasFilesFor("POST_XRAY")) &&
                renderAttachmentsFor("POST_XRAY")}
            </div>

            {/* New / Follow-up X-Ray */}
            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/40">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.followupXrayReviewed}
                  onChange={(e) =>
                    setField("followupXrayReviewed", e.target.checked)
                  }
                  className="w-4 h-4 accent-[#16325c]"
                />
                New / Follow-up X-Ray Reviewed (Images / Videos)
              </label>
              {(form.followupXrayReviewed || hasFilesFor("FOLLOWUP_XRAY")) &&
                renderAttachmentsFor("FOLLOWUP_XRAY")}
            </div>

            {/* CT Scan */}
            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/40">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.ctScanEvaluated}
                  onChange={(e) => setField("ctScanEvaluated", e.target.checked)}
                  className="w-4 h-4 accent-[#16325c]"
                />
                CT Scan Performed / Evaluated (Videos)
              </label>
              {(form.ctScanEvaluated || hasFilesFor("CT_VIDEO")) &&
                renderAttachmentsFor("CT_VIDEO")}
            </div>

            {/* Virology */}
            <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50 space-y-3">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.virologyChecked}
                  onChange={(e) => setField("virologyChecked", e.target.checked)}
                  className="w-4 h-4 accent-[#16325c]"
                />
                Virology Screening
              </label>

              {form.virologyChecked && (
                <div className="pl-6 space-y-3">
                  <div className="flex flex-wrap gap-3">
                    {VIROLOGY_OPTIONS.map((opt) => (
                      <label
                        key={opt}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                          form.virologyOptions.includes(opt)
                            ? "border-purple-400 bg-purple-50 text-purple-900"
                            : "border-slate-300 bg-white text-slate-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={form.virologyOptions.includes(opt)}
                          onChange={() => toggleVirologyOption(opt)}
                          className="accent-purple-700"
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                  {form.virologyOptions.includes("Others") && (
                    <input
                      type="text"
                      value={form.virologyOther}
                      onChange={(e) => setField("virologyOther", e.target.value)}
                      placeholder="Specify other virology finding..."
                      className="w-full max-w-md px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                    />
                  )}
                </div>
              )}
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* 4C. Cardiac & Special Workup */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              C. Cardiac & Special Workup
            </h3>

            {/* ECG */}
            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/40">
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-sm font-semibold text-slate-800">
                  ECG Performed & Evaluated:
                </span>
                {(
                  [
                    { value: "NOT_DONE", label: "Not Done" },
                    { value: "NORMAL", label: "Normal" },
                    { value: "ABNORMAL", label: "Abnormal" },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.value}
                    className="inline-flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="ecgStatus"
                      checked={form.ecgStatus === opt.value}
                      onChange={() => setField("ecgStatus", opt.value)}
                      className="accent-[#16325c]"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
              {(form.ecgStatus !== "NOT_DONE" || hasFilesFor("ECG")) &&
                renderAttachmentsFor("ECG")}
            </div>

            {/* Echocardiography */}
            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/40">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.echoPerformed}
                    onChange={(e) => setField("echoPerformed", e.target.checked)}
                    className="w-4 h-4 accent-[#16325c]"
                  />
                  Echocardiography (Mandatory if Age &gt; 60 years)
                </label>
                {echoMandatory && !form.echoPerformed && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                    <AlertTriangle className="w-3.5 h-3.5" /> Mandatory for Age{" "}
                    {ageNumber}
                  </span>
                )}
              </div>
              {(form.echoPerformed || hasFilesFor("ECHO")) &&
                renderAttachmentsFor("ECHO")}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: ANESTHESIA FITNESS & ADMINISTRATIVE LOGISTICS */}
      <section
        id="sec-anesthesia"
        className="scroll-mt-32 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div className="bg-[#16325c]/5 border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#16325c]">
            5. Anesthesia Fitness & Administrative Logistics
          </h2>
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-slate-800">
              Anesthetic Clearance
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <label
                className={`flex-1 flex items-center gap-2 p-3 rounded-xl border text-sm font-medium cursor-pointer transition ${
                  form.anestheticClearance === "APPROVED"
                    ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                    : "border-slate-300 text-slate-700"
                }`}
              >
                <input
                  type="radio"
                  name="anestheticClearance"
                  checked={form.anestheticClearance === "APPROVED"}
                  onChange={() => setField("anestheticClearance", "APPROVED")}
                  className="accent-emerald-600"
                />
                Approved (Fit)
              </label>
              <label
                className={`flex-1 flex items-center gap-2 p-3 rounded-xl border text-sm font-medium cursor-pointer transition ${
                  form.anestheticClearance === "PENDING_NOT_FIT"
                    ? "border-amber-500 bg-amber-50 text-amber-900"
                    : "border-slate-300 text-slate-700"
                }`}
              >
                <input
                  type="radio"
                  name="anestheticClearance"
                  checked={form.anestheticClearance === "PENDING_NOT_FIT"}
                  onChange={() =>
                    setField("anestheticClearance", "PENDING_NOT_FIT")
                  }
                  className="accent-amber-600"
                />
                Pending / Not Fit
              </label>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-bold text-slate-800">
              Funding / Financial Status
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {FUNDING_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs sm:text-sm cursor-pointer transition ${
                    form.fundingStatus === opt.value
                      ? "border-[#16325c] bg-sky-50 text-[#16325c] font-semibold"
                      : "border-slate-300 text-slate-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="fundingStatus"
                    checked={form.fundingStatus === opt.value}
                    onChange={() => setField("fundingStatus", opt.value)}
                    className="accent-[#16325c]"
                  />
                  <span>
                    {opt.label}{" "}
                    <span className="text-slate-500 font-normal">
                      ({opt.arabic})
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: CASE SUMMARY */}
      <section
        id="sec-summary"
        className="scroll-mt-32 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div className="bg-[#16325c]/5 border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#16325c]">
            Case Summary
          </h2>
        </div>
        <div className="p-5">
          <textarea
            rows={5}
            value={form.caseSummary}
            onChange={(e) => setField("caseSummary", e.target.value)}
            placeholder="Write the clinical case summary, surgical plan, implant notes, or special pre-op instructions..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
          />
        </div>
      </section>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 shadow-lg no-print">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                Unsaved changes
              </span>
            ) : isEdit ? (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-500">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                All changes saved
              </span>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-500">
                New patient draft
              </span>
            )}
            <span className="hidden md:inline text-slate-400">
              · <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] text-slate-600">Ctrl+S</kbd>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isEdit && form.id && (
              <Link
                href={`/hospitals/${hospitalId}/patients/${form.id}/print`}
                target="_blank"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
              >
                <Printer className="w-3.5 h-3.5" /> Paper PDF
              </Link>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-sm font-semibold shadow-sm transition disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {isEdit ? "Save Profile" : "Create Profile"}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete patient profile?"
        description={`This will remove "${form.patientName || "this patient"}" from the active hospital workspace. This action is recorded in the audit log.`}
        confirmLabel="Delete Profile"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </form>
  );
}
