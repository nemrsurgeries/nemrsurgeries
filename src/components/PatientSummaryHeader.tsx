"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
} from "lucide-react";
import type { CaseStatus, DiabetesStatus, LimbDominance } from "@/db/schema";
import { CASE_STATUS_META } from "@/lib/constants";
import { daysSince, type Readiness } from "@/lib/readiness";

interface PatientSummaryHeaderProps {
  readiness: Readiness;
  isDirty: boolean;
  age: number | null;
  limbDominance: LimbDominance | "";
  dateOfAdmission: string;
  dateOfFracture: string;
  diabetesStatus: DiabetesStatus | "";
  hba1c: string;
  virologyChecked: boolean;
  virologyOptions: string[];
  virologyOther: string;
  caseStatus?: CaseStatus;
  scheduledSurgeryDate?: string;
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export function PatientSummaryHeader({
  readiness,
  isDirty,
  age,
  limbDominance,
  dateOfAdmission,
  dateOfFracture,
  diabetesStatus,
  hba1c,
  virologyChecked,
  virologyOptions,
  virologyOther,
  caseStatus,
  scheduledSurgeryDate,
}: PatientSummaryHeaderProps) {
  const admittedDays = daysSince(dateOfAdmission);
  const fractureDays = daysSince(dateOfFracture);

  const virologyPositives = virologyOptions
    .map((v) => (v === "Others" ? virologyOther.trim() || "Other" : v))
    .filter(Boolean);

  const facts: Array<{ label: string; value: string; tone?: "alert" }> = [];
  if (age !== null) facts.push({ label: "Age", value: `${age} yrs` });
  if (limbDominance) {
    facts.push({
      label: "Side",
      value: limbDominance === "RIGHT" ? "Right" : "Left",
    });
  }
  if (dateOfAdmission) {
    facts.push({
      label: "Admitted",
      value:
        admittedDays !== null
          ? `${dateOfAdmission} · day ${admittedDays + 1}`
          : dateOfAdmission,
    });
  }
  if (dateOfFracture) {
    facts.push({
      label: "Fracture",
      value:
        fractureDays !== null
          ? fractureDays === 0
            ? "Today"
            : `${plural(fractureDays, "day")} ago`
          : dateOfFracture,
    });
  }
  if (diabetesStatus) {
    facts.push({
      label: "Diabetes",
      value:
        diabetesStatus === "DIABETIC"
          ? `Diabetic${hba1c ? ` · HbA1c ${hba1c}%` : ""}`
          : "Non-diabetic",
    });
  }
  if (virologyChecked) {
    facts.push(
      virologyPositives.length > 0
        ? { label: "Virology", value: virologyPositives.join(", "), tone: "alert" }
        : { label: "Virology", value: "Screened" }
    );
  }
  if (scheduledSurgeryDate) {
    facts.push({ label: "OR Date", value: scheduledSurgeryDate });
  }
  if (caseStatus && caseStatus !== "PRE_OP") {
    facts.push({
      label: "Status",
      value: CASE_STATUS_META[caseStatus]?.label ?? caseStatus,
    });
  }

  const { ready, done, total, pct, missing } = readiness;

  return (
    <section
      aria-label="Pre-op readiness summary"
      className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
    >
      <div className="flex flex-col md:flex-row">
        {/* Status panel */}
        <div
          className={`md:w-64 shrink-0 p-4 sm:p-5 border-b md:border-b-0 md:border-r ${
            ready
              ? "bg-emerald-50 border-emerald-200"
              : "bg-amber-50 border-amber-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {ready ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            ) : (
              <CircleDashed className="w-5 h-5 text-amber-700 shrink-0" />
            )}
            <span
              className={`text-base font-bold ${
                ready ? "text-emerald-800" : "text-amber-900"
              }`}
            >
              {ready ? "Ready for OR" : "Not ready for OR"}
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            {done} of {total} pre-op checks complete
          </p>
          <div className="mt-2.5 w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                ready ? "bg-emerald-500" : pct >= 60 ? "bg-sky-600" : "bg-amber-500"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          {isDirty && (
            <p className="text-[11px] text-slate-500 mt-2">
              Includes unsaved changes
            </p>
          )}
        </div>

        {/* Blockers */}
        <div className="flex-1 min-w-0 p-4 sm:p-5">
          {ready ? (
            <p className="text-sm text-slate-700">
              All pre-op checks are complete. Review the case summary and print
              the paper form for the OR.
            </p>
          ) : (
            <>
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                What&apos;s missing
              </h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {missing.map((item) => {
                  const critical = item.id === "echo";
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.section}`}
                        className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-sm transition ${
                          critical
                            ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-50"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <AlertTriangle
                          className={`w-3.5 h-3.5 shrink-0 ${
                            critical ? "text-red-600" : "text-amber-700"
                          }`}
                        />
                        <span className="flex-1 min-w-0 leading-snug">
                          {item.message}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:translate-x-0.5 transition" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {facts.length > 0 && (
            <dl
              className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-x-5 gap-y-2"
              suppressHydrationWarning
            >
              {facts.map((f) => (
                <div key={f.label} className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {f.label}
                  </dt>
                  <dd
                    className={`text-sm font-medium ${
                      f.tone === "alert" ? "text-purple-800" : "text-slate-800"
                    }`}
                    suppressHydrationWarning
                  >
                    {f.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </section>
  );
}
