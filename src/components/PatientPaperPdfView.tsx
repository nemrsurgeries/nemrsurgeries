"use client";

import { Fragment, useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
} from "lucide-react";
import type { AttachmentCategory } from "@/db/schema";
import {
  CASE_STATUS_META,
  formatDoctorCaseRole,
  FUNDING_OPTIONS,
} from "@/lib/constants";
import { DownloadPdfButton, PrintPdfButton } from "@/components/DownloadPdfButton";
import type { PatientFormData } from "@/components/PatientFormClient";
import { isLocationUrl } from "@/components/HospitalLocationLink";
import {
  buildAppendixItems,
  buildPaperFileName,
  formatAttachmentChipLabel,
} from "@/lib/paper-labels";
import { formatLabResult, LAB_TEST_ROWS } from "@/lib/labs";
import { computeReadiness } from "@/lib/readiness";

export interface PaperAttachmentItem {
  id: string;
  category: AttachmentCategory;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl: string;
  permanentUrl: string;
}

interface PatientPaperPdfViewProps {
  hospitalId: string;
  hospitalSlug: string;
  patientSlug: string;
  hospitalName: string;
  hospitalLocation: string | null;
  patient: PatientFormData;
  attachments: PaperAttachmentItem[];
}

function Checkbox({
  checked,
  label,
}: {
  checked: boolean;
  label: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-900">
      <span
        className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[2px] border text-[10px] font-bold leading-none shrink-0 ${
          checked
            ? "bg-[#16325c] border-[#16325c] text-white"
            : "bg-white border-slate-500 text-transparent"
        }`}
      >
        ✓
      </span>
      <span>{label}</span>
    </span>
  );
}

function DottedField({
  label,
  value,
  suffix,
  className = "",
}: {
  label: string;
  value?: string | null;
  suffix?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-baseline gap-1.5 text-[11px] ${className}`}>
      <span className="font-bold text-slate-900 shrink-0">{label}</span>
      <span className="flex-1 border-b border-dotted border-slate-400 px-1 pb-0.5 text-slate-900 font-medium min-h-[16px]">
        {value?.trim() ? value : "\u00A0"}
      </span>
      {suffix && (
        <span className="font-semibold text-slate-700 shrink-0">{suffix}</span>
      )}
    </div>
  );
}

function InlineAttachmentLinks({
  items,
}: {
  items: PaperAttachmentItem[];
}) {
  if (items.length === 0) {
    return (
      <span className="text-[10px] italic text-slate-400">
        No files
      </span>
    );
  }

  return (
    <div className="contents">
      {items.map((att, idx) => {
        const isImage = att.mimeType.startsWith("image/");
        const isVideo = att.mimeType.startsWith("video/");
        return (
          <a
            key={att.id}
            href={att.permanentUrl}
            target="_blank"
            rel="noreferrer"
            title={att.fileName || undefined}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-sky-300 bg-sky-50/80 text-[#16325c] hover:bg-sky-100 text-[10px] font-semibold underline decoration-sky-400 underline-offset-2 whitespace-nowrap"
          >
            {isImage ? (
              <ImageIcon className="w-2.5 h-2.5 shrink-0 text-sky-700" />
            ) : isVideo ? (
              <Film className="w-2.5 h-2.5 shrink-0 text-purple-700" />
            ) : (
              <FileText className="w-2.5 h-2.5 shrink-0 text-red-700" />
            )}
            <span>{formatAttachmentChipLabel(att, idx)}</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-70" />
          </a>
        );
      })}
    </div>
  );
}

export function PatientPaperPdfView({
  hospitalId,
  hospitalSlug,
  patientSlug,
  hospitalName,
  hospitalLocation,
  patient,
  attachments,
}: PatientPaperPdfViewProps) {
  const [includeMediaAppendix, setIncludeMediaAppendix] = useState(true);

  const byCategory = (cat: AttachmentCategory) =>
    attachments.filter((a) => a.category === cat);

  const parsedAge = patient.age.trim() ? Number(patient.age) : null;
  const ageNumber =
    parsedAge !== null && !Number.isNaN(parsedAge) ? parsedAge : null;

  const readiness = computeReadiness({
    age: ageNumber,
    preReductionXrayReviewed: patient.preReductionXrayReviewed,
    virologyChecked: patient.virologyChecked,
    ecgStatus: patient.ecgStatus,
    echoPerformed: patient.echoPerformed,
    anestheticClearance: patient.anestheticClearance,
    fundingStatus: patient.fundingStatus,
  });
  const echoMandatoryMissing = readiness.echoRequired;

  // Date + time so two exports on the same day can be told apart.
  // Rendered on the client only to avoid a server/client clock mismatch.
  const [exportedAt, setExportedAt] = useState("");
  useEffect(() => {
    setExportedAt(
      new Date().toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    );
  }, []);

  // Dark-theme colour overrides use !important and would otherwise print a
  // dark page around the sheet. Switch to the light theme while printing.
  useEffect(() => {
    const root = document.documentElement;
    let wasDark = false;
    function onBeforePrint() {
      wasDark = root.classList.contains("dark");
      if (wasDark) root.classList.remove("dark");
    }
    function onAfterPrint() {
      if (wasDark) root.classList.add("dark");
    }
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
    };
  }, []);

  const profileHref = `/hospitals/${hospitalSlug}/patients/${patientSlug}`;

  const downloadHref = `/api/hospitals/${hospitalId}/patients/${patient.id}/pdf${
    includeMediaAppendix ? "" : "?appendix=0"
  }`;

  // Built on click, so a page left open overnight still gets today's date.
  const getPdfFileName = () => `${buildPaperFileName(patient.patientName)}.pdf`;

  // The PDF opens in its own tab from the profile, so "Close" returns the
  // user to the profile they already have open. If the browser refuses to
  // close the tab (e.g. it was opened directly), fall back to navigating.
  function handleClose() {
    window.close();
    setTimeout(() => {
      if (!window.closed) window.location.href = profileHref;
    }, 150);
  }

  return (
    <div className="min-h-screen print:min-h-0 bg-slate-200/80 py-6 px-3 sm:px-6 print:bg-white print:p-0">
      {/* Dedicated A4 Print CSS */}
      <style jsx global>{`
        /* Zero page margins: the browser then has no room to print its own
           date/title/URL header and footer. The 10mm paper margin is
           applied as padding on the sheet instead. */
        @page {
          size: A4 portrait;
          margin: 0;
        }
        @media print {
          html,
          body {
            background: #ffffff !important;
            min-height: 0 !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .paper-sheet {
            display: block !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            margin: 0 !important;
            padding: 8mm 11mm !important;
            width: 100% !important;
            max-width: 210mm !important;
            min-height: 0 !important;
            height: auto !important;
          }
          /* Ctrl+P prints this page rather than the generated PDF. Scale the
             form to fit one A4 page, and drop the footer: on its own it would
             spill onto an otherwise empty second page. */
          .paper-sheet .paper-body {
            zoom: 0.86;
          }
          .paper-sheet > footer {
            display: none !important;
          }
          .paper-sheet .paper-body > * {
            margin-block: 0 !important;
          }
          .paper-sheet .paper-body > * + * {
            margin-top: 2mm !important;
          }
          .paper-sheet .paper-section {
            padding-top: 1.6mm !important;
            padding-bottom: 1.8mm !important;
          }
          .paper-section {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .paper-appendix {
            break-before: page;
            page-break-before: always;
            padding-top: 2mm !important;
          }
        }
      `}</style>

      {/* Top Action Bar (Hidden in PDF) */}
      <div className="max-w-[210mm] mx-auto mb-4 bg-white rounded-2xl border border-slate-200 shadow-sm px-4 py-2.5 flex flex-wrap md:flex-nowrap items-center justify-between gap-2.5 no-print">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16325c] hover:underline cursor-pointer shrink-0"
            title="Close this tab and return to the patient profile"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Close
          </button>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <span className="text-xs text-slate-600 hidden sm:inline truncate">
            Attachments embedded as{" "}
            <strong className="text-[#16325c]">clickable PDF links</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 md:shrink-0">
          {attachments.length > 0 && (
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={includeMediaAppendix}
                onChange={(e) => setIncludeMediaAppendix(e.target.checked)}
                className="accent-[#16325c] w-3.5 h-3.5"
              />
              Visual Appendix ({attachments.length})
            </label>
          )}
          <PrintPdfButton href={downloadHref} getFileName={getPdfFileName} />
          <DownloadPdfButton
            href={downloadHref}
            getFileName={getPdfFileName}
          />
        </div>
      </div>

      {/* A4 Paper Sheet (horizontally scrollable on narrow phones so A4 columns never squish) */}
      <div className="overflow-x-auto pb-4 print:overflow-visible print:pb-0">
      <article className="paper-sheet min-w-[680px] max-w-[210mm] min-h-[277mm] mx-auto bg-white shadow-xl border border-slate-300 rounded-md p-[10mm] sm:p-[12mm] print:min-w-0 print:rounded-none flex flex-col justify-between">
        <div className="paper-body space-y-3">
          {/* Official Navy Hospital Paper Banner */}
          <header className="bg-[#16325c] text-white rounded-md px-5 py-3.5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-[17px] font-extrabold tracking-wide uppercase leading-tight">
                  PREOPERATIVE PATIENT PREPARATION &amp; WORKFLOW FORM
                </h1>
                <p className="text-[10.5px] text-sky-200 mt-0.5">
                  Department of Orthopedics • {hospitalName}
                  {hospitalLocation ? (
                    isLocationUrl(hospitalLocation) ? (
                      <>
                        {" "}
                        •{" "}
                        <a
                          href={hospitalLocation.trim()}
                          target="_blank"
                          rel="noreferrer"
                          className="underline text-sky-100"
                        >
                          Hospital Map
                        </a>
                      </>
                    ) : (
                      ` (${hospitalLocation})`
                    )
                  ) : (
                    ""
                  )}{" "}
                  • Mandatory Pre-Op Assessment
                </p>
              </div>
              {patient.mrnId && (
                <div className="text-right shrink-0 bg-white/10 border border-white/20 rounded px-2.5 py-1">
                  <div className="text-[8.5px] uppercase tracking-wider text-sky-200">
                    MRN / ID
                  </div>
                  <div className="text-[11px] font-mono font-bold">
                    {patient.mrnId}
                  </div>
                </div>
              )}
            </div>
          </header>

          {/* OR Readiness (same rules as the workspace list and profile) */}
          <div
            className={`paper-section rounded-md border-l-4 border px-3.5 py-2 text-[11px] flex items-center justify-between gap-3 ${
              readiness.ready
                ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                : "border-amber-500 bg-amber-50 text-amber-900"
            }`}
          >
            <div className="min-w-0 flex-1">
              {readiness.ready ? (
                <div className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  READY FOR OR
                  <span className="font-normal">
                    — all {readiness.total} pre-op checks complete
                  </span>
                </div>
              ) : (
                <div className="leading-relaxed">
                  <span className="font-bold">
                    ⚠ NOT READY FOR OR ({readiness.done}/{readiness.total} checks
                    complete):
                  </span>{" "}
                  {readiness.missing.map((item, i) => (
                    <span key={item.id}>
                      {i > 0 && " · "}
                      <span
                        className={
                          item.id === "echo" ? "font-semibold text-red-700" : ""
                        }
                      >
                        {item.message}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
            {(patient.scheduledSurgeryDate ||
              (patient.caseStatus && patient.caseStatus !== "PRE_OP")) && (
              <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-bold">
                {patient.caseStatus && patient.caseStatus !== "PRE_OP" && (
                  <span className="px-2 py-0.5 rounded bg-white/80 border border-current/25">
                    {CASE_STATUS_META[patient.caseStatus]?.label}
                  </span>
                )}
                {patient.scheduledSurgeryDate && (
                  <span className="px-2 py-0.5 rounded bg-[#16325c] text-white font-mono">
                    OR: {patient.scheduledSurgeryDate}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 1. PATIENT IDENTIFICATION & CLINICAL DEMOGRAPHICS */}
          <section className="paper-section rounded-md border border-slate-300 px-3.5 py-2.5 space-y-2">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wide text-[#16325c] border-b border-sky-600/60 pb-1">
              1. Patient Identification &amp; Clinical Demographics
            </h2>
            <div className="grid grid-cols-12 gap-x-4 gap-y-2 pt-0.5">
              <DottedField
                label="Patient Name:"
                value={patient.patientName}
                className="col-span-6"
              />
              <DottedField
                label="Age:"
                value={patient.age}
                suffix="Yrs"
                className="col-span-2"
              />
              <DottedField
                label="Phone No:"
                value={patient.phoneNo}
                className="col-span-4"
              />

              <div className="col-span-4 flex items-center gap-2.5 text-[11px]">
                <span className="font-bold text-slate-900">
                  Limb / Dominance:
                </span>
                <Checkbox
                  checked={patient.limbDominance === "RIGHT"}
                  label="Right"
                />
                <Checkbox
                  checked={patient.limbDominance === "LEFT"}
                  label="Left"
                />
              </div>
              <DottedField
                label="Date of Admission:"
                value={patient.dateOfAdmission}
                className="col-span-4"
              />
              <DottedField
                label="MRN / ID:"
                value={patient.mrnId}
                className="col-span-4"
              />
            </div>
          </section>

          {/* 2. FRACTURE DETAILS & CLINICAL HISTORY */}
          <section className="paper-section rounded-md border border-slate-300 px-3.5 py-2.5 space-y-2">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wide text-[#16325c] border-b border-sky-600/60 pb-1">
              2. Fracture Details &amp; Clinical History
            </h2>
            <div className="grid grid-cols-2 gap-4 pt-0.5">
              <div className="space-y-2">
                <div>
                  <div className="text-[11px] font-bold text-slate-900 mb-1">
                    Fracture Description &amp; Classification:
                  </div>
                  <div className="min-h-[38px] rounded border border-dashed border-slate-300 px-2 py-1 text-[11px] text-slate-900 whitespace-pre-wrap">
                    {patient.fractureDescription || "—"}
                  </div>
                </div>
                <DottedField
                  label="Date of Fracture:"
                  value={patient.dateOfFracture}
                />
              </div>

              <div className="space-y-2">
                <div>
                  <div className="text-[11px] font-bold text-slate-900 mb-1">
                    Relevant Medical History:
                  </div>
                  <div className="min-h-[28px] rounded border border-dashed border-slate-300 px-2 py-1 text-[11px] text-slate-900 whitespace-pre-wrap">
                    {patient.relevantMedicalHistory || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-slate-900 mb-1">
                    Past Surgical History:
                  </div>
                  <div className="min-h-[28px] rounded border border-dashed border-slate-300 px-2 py-1 text-[11px] text-slate-900 whitespace-pre-wrap">
                    {patient.pastSurgicalHistory || "—"}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3. TRAUMA TRIAGE & COMORBIDITY SCREEN */}
          <section className="paper-section rounded-md border border-slate-300 px-3.5 py-2.5 space-y-2">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wide text-[#16325c] border-b border-sky-600/60 pb-1">
              3. Trauma Triage &amp; Comorbidity Screen
            </h2>
            <div className="grid grid-cols-2 gap-4 pt-0.5">
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-slate-900">
                  Road Traffic Accident (RTA) Screen:
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <Checkbox
                    checked={patient.rtaFastScanPerformed}
                    label="FAST Scan Performed"
                  />
                  <Checkbox
                    checked={patient.rtaSurgicallyFree}
                    label="Surgically Free of Abd / Chest Trauma"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-bold text-slate-900">
                  Diabetes Mellitus Status:
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Checkbox
                    checked={patient.diabetesStatus === "NON_DIABETIC"}
                    label="Non-Diabetic"
                  />
                  <Checkbox
                    checked={patient.diabetesStatus === "DIABETIC"}
                    label="Diabetic"
                  />
                  <DottedField
                    label="HbA1c:"
                    value={
                      patient.diabetesStatus === "DIABETIC" ? patient.hba1c : ""
                    }
                    suffix="%"
                    className="w-28"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 4. PREOPERATIVE INVESTIGATIONS & LABORATORY RESULTS */}
          <section className="paper-section rounded-md border border-slate-300 px-3.5 py-2.5 space-y-2.5">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wide text-[#16325c] border-b border-sky-600/60 pb-1">
              4. Preoperative Investigations &amp; Laboratory Results
            </h2>

            {/* A. Laboratory Profile */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <div className="text-[11px] font-bold text-slate-900">
                A. Laboratory Profile{" "}
                <span className="font-normal text-slate-500">
                  (Click to view uploaded reports)
                </span>
              </div>
              <InlineAttachmentLinks items={byCategory("LAB")} />
            </div>
            <table className="w-full table-fixed border-collapse text-[10px] text-slate-900">
              <thead>
                <tr className="bg-sky-50 text-left text-[#16325c]">
                  {["left", "right"].map((side) => (
                    <Fragment key={side}>
                      <th className="w-[19%] border border-slate-300 px-1.5 py-0.5">
                        Investigation
                      </th>
                      <th className="w-[24%] border border-slate-300 px-1.5 py-0.5">
                        Result
                      </th>
                      <th className="w-[7%] border border-slate-300 px-1.5 py-0.5">
                        Done
                      </th>
                    </Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LAB_TEST_ROWS.map((row) => (
                  <tr key={row[0].id}>
                    {row.map((test) => {
                      const result = formatLabResult(test, patient.labResults);
                      return (
                        <Fragment key={test.id}>
                          <td className="border border-slate-300 px-1.5 py-0.5">
                            <div className="font-semibold">{test.name}</div>
                            <div className="text-[8px] text-slate-500">
                              {test.units}
                            </div>
                          </td>
                          <td className="border border-slate-300 px-1.5 py-0.5 font-semibold">
                            {result}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-0.5 text-center">
                            <Checkbox checked={Boolean(result)} label="" />
                          </td>
                        </Fragment>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* B. Radiological & Imaging Profile */}
            <div className="space-y-2 border-t border-slate-200 pt-2">
              <div className="text-[11px] font-bold text-slate-900">
                B. Radiological &amp; Imaging Profile{" "}
                <span className="font-normal text-slate-500">
                  (Click any link to open X-rays / CT videos)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                <div className="space-y-1">
                  <Checkbox
                    checked={patient.preReductionXrayReviewed}
                    label="Pre-Reduction X-Ray Reviewed"
                  />
                  <div className="pl-5 flex flex-wrap items-center gap-1.5">
                    <InlineAttachmentLinks items={byCategory("PRE_XRAY")} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Checkbox
                    checked={patient.postReductionXrayReviewed}
                    label="Post-Reduction X-Ray Reviewed"
                  />
                  <div className="pl-5 flex flex-wrap items-center gap-1.5">
                    <InlineAttachmentLinks items={byCategory("POST_XRAY")} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Checkbox
                    checked={patient.followupXrayReviewed}
                    label="New / Follow-up X-Ray Reviewed"
                  />
                  <div className="pl-5 flex flex-wrap items-center gap-1.5">
                    <InlineAttachmentLinks items={byCategory("FOLLOWUP_XRAY")} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Checkbox
                    checked={patient.ctScanEvaluated}
                    label="CT Scan Performed / Evaluated"
                  />
                  <div className="pl-5 flex flex-wrap items-center gap-1.5">
                    <InlineAttachmentLinks items={byCategory("CT_VIDEO")} />
                  </div>
                </div>
              </div>

              {/* Virology */}
              <div className="pt-1 flex flex-wrap items-center gap-3 text-[11px]">
                <Checkbox
                  checked={patient.virologyChecked}
                  label={<strong>Virology Checked:</strong>}
                />
                {patient.virologyChecked ? (
                  <span className="text-slate-900 font-medium">
                    {patient.virologyOptions.length > 0
                      ? patient.virologyOptions.join(", ")
                      : "Checked (No specific markers selected)"}
                    {patient.virologyOther
                      ? ` — ${patient.virologyOther}`
                      : ""}
                  </span>
                ) : (
                  <span className="text-slate-400 italic">Not checked</span>
                )}
              </div>
            </div>

            {/* C. Cardiac & Special Workup */}
            <div className="space-y-1.5 border-t border-slate-200 pt-2">
              <div className="text-[11px] font-bold text-slate-900">
                C. Cardiac &amp; Special Workup
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Checkbox
                    checked={patient.ecgStatus !== "NOT_DONE"}
                    label={
                      <>
                        ECG Performed &amp; Evaluated{" "}
                        <strong className="text-[#16325c]">
                          (
                          {patient.ecgStatus === "NORMAL"
                            ? "Normal"
                            : patient.ecgStatus === "ABNORMAL"
                            ? "Abnormal"
                            : "Not Done"}
                          )
                        </strong>
                      </>
                    }
                  />
                  <InlineAttachmentLinks items={byCategory("ECG")} />
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Checkbox
                    checked={patient.echoPerformed}
                    label="Echocardiography (Mandatory if Age > 60 yrs)"
                  />
                  {echoMandatoryMissing && (
                    <div className="text-[10px] font-bold text-red-700 mt-0.5">
                      ⚠ Required: Patient age is over 60 years
                    </div>
                  )}
                  <InlineAttachmentLinks items={byCategory("ECHO")} />
                </div>
              </div>
            </div>
          </section>

          {/* 5. ANESTHESIA FITNESS & ADMINISTRATIVE LOGISTICS */}
          <section className="paper-section rounded-md border border-slate-300 px-3.5 py-2.5 space-y-2">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wide text-[#16325c] border-b border-sky-600/60 pb-1">
              5. Anesthesia Fitness &amp; Administrative Logistics
            </h2>
            <div className="grid grid-cols-3 gap-4 pt-0.5">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-900">
                  Anesthetic Clearance:
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <Checkbox
                    checked={patient.anestheticClearance === "APPROVED"}
                    label="Approved (Fit)"
                  />
                  <Checkbox
                    checked={patient.anestheticClearance === "PENDING_NOT_FIT"}
                    label="Pending / Not Fit"
                  />
                </div>
                {/* Left blank on purpose: signed by hand. */}
                <div className="pt-1">
                  <div className="text-[11px] font-bold text-slate-900">
                    Anesthetist Name &amp; Signature:
                  </div>
                  <div className="h-8 border-b border-dotted border-slate-500" />
                </div>
              </div>

              <div className="col-span-2 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-900">
                  Funding / Financial Status:
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {FUNDING_OPTIONS.map((opt) => (
                    <Checkbox
                      key={opt.value}
                      checked={patient.fundingStatus === opt.value}
                      label={
                        <span>
                          {opt.label}{" "}
                          <span className="text-slate-600">({opt.arabic})</span>
                        </span>
                      }
                    />
                  ))}
                </div>
                {byCategory("FUNDING").length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <InlineAttachmentLinks items={byCategory("FUNDING")} />
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 6. CASE SUMMARY */}
          <section className="paper-section rounded-md border border-slate-300 px-3.5 py-2.5 space-y-1.5">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wide text-[#16325c] border-b border-sky-600/60 pb-1">
              6. Case Summary &amp; Surgical Plan
            </h2>
            <div className="min-h-[44px] rounded border border-dashed border-slate-300 px-2.5 py-1.5 text-[11px] text-slate-900 whitespace-pre-wrap leading-relaxed">
              {patient.caseSummary || "—"}
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
              <span>
                Prepared by: <strong>{patient.createdByName || "—"}</strong>
                {formatDoctorCaseRole(
                  patient.doctorRole,
                  patient.doctorRoleOther
                )
                  ? ` (${formatDoctorCaseRole(patient.doctorRole, patient.doctorRoleOther)})`
                  : ""}
                {patient.updatedByName
                  ? ` • Updated by: ${patient.updatedByName}`
                  : ""}
              </span>
              <span className="font-mono" suppressHydrationWarning>
                Exported: {exportedAt}
              </span>
            </div>
          </section>
        </div>

        {/* Paper Footer */}
        <footer className="mt-4 print:mt-2 pt-2 border-t border-slate-300 flex items-center justify-between text-[9.5px] text-slate-500">
          <span>
            Preoperative Patient Preparation &amp; Surgical Workflow Form |
            Confidential
          </span>
          <span>
            {hospitalName} • Digital PDF with Clickable Clinical Media
          </span>
        </footer>

        {/* Optional Page 2: Clickable Visual Clinical Media Appendix */}
        {includeMediaAppendix && attachments.length > 0 && (
          <div className="paper-appendix pt-6 mt-6 border-t-2 border-dashed border-slate-300 print:border-none print:pt-0 print:mt-0 space-y-3">
            <div className="bg-[#16325c] text-white rounded-md px-4 py-2.5 flex items-center justify-between">
              <div>
                <h2 className="text-[13px] font-extrabold uppercase tracking-wide">
                  Clinical Media &amp; Attachments Appendix
                </h2>
                <p className="text-[10px] text-sky-200">
                  Patient: {patient.patientName}
                  {patient.mrnId ? ` (MRN: ${patient.mrnId})` : ""} • Click any
                  image, PDF, or video to open full resolution
                </p>
              </div>
              <span className="text-[10px] font-mono bg-white/15 px-2 py-0.5 rounded">
                {attachments.length} Files
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {buildAppendixItems(attachments).map(({ att, section, label, fileName }) => {
                const isImage = att.mimeType.startsWith("image/");
                const isVideo = att.mimeType.startsWith("video/");
                return (
                  <a
                    key={att.id}
                    href={att.permanentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="paper-section block rounded-md border border-slate-300 overflow-hidden bg-white hover:border-[#16325c] transition"
                  >
                    {isImage ? (
                      <div className="h-36 w-full bg-slate-950 flex items-center justify-center overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={att.previewUrl}
                          alt={`${section}: ${label}`}
                          className="max-h-36 w-full object-contain"
                        />
                      </div>
                    ) : isVideo ? (
                      <div className="h-28 w-full bg-slate-900 text-white flex flex-col items-center justify-center gap-1.5 px-2 text-center">
                        <Film className="w-7 h-7 text-sky-300" />
                        <span className="text-[10.5px] font-semibold">
                          Click to Play Video
                        </span>
                      </div>
                    ) : (
                      <div className="h-28 w-full bg-slate-50 text-[#16325c] flex flex-col items-center justify-center gap-1.5 px-2 text-center">
                        <FileText className="w-7 h-7 text-red-600" />
                        <span className="text-[10.5px] font-semibold">
                          Click to Open PDF / Document
                        </span>
                      </div>
                    )}
                    <div className="px-2.5 py-1.5 border-t border-slate-200 bg-slate-50/70">
                      <div className="text-[9.5px] font-bold uppercase tracking-wide text-[#16325c]">
                        {section}
                      </div>
                      <div className="text-[10.5px] font-medium text-slate-800 truncate underline decoration-sky-400">
                        {label}
                        {fileName ? ` • ${fileName}` : ""}
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </article>
      </div>
    </div>
  );
}
