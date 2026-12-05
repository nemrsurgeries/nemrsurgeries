"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileStack,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { FUNDING_LABELS, FUNDING_OPTIONS } from "@/lib/constants";
import type { PatientSummary } from "@/lib/patients-query";
import { ConfirmDialog } from "@/components/ConfirmDialog";

function computeReadiness(p: PatientSummary): {
  done: number;
  total: number;
  pct: number;
  echoRequired: boolean;
} {
  const echoRequired = p.age !== null && p.age > 60 && !p.echoPerformed;
  const checks = [
    p.preReductionXrayReviewed,
    p.virologyChecked,
    p.ecgStatus !== "NOT_DONE",
    p.age !== null && p.age > 60 ? p.echoPerformed : true,
    p.anestheticClearance === "APPROVED",
    Boolean(p.fundingStatus && p.fundingStatus !== "PRIVATE_PENDING"),
  ];
  const done = checks.filter(Boolean).length;
  const total = checks.length;
  return {
    done,
    total,
    pct: Math.round((done / total) * 100),
    echoRequired,
  };
}

export function HospitalWorkspaceClient({
  hospitalId,
  hospitalName,
  hospitalLocation,
  initialPatients,
}: {
  hospitalId: string;
  hospitalName: string;
  hospitalLocation: string | null;
  initialPatients: PatientSummary[];
}) {
  const [patients, setPatients] = useState<PatientSummary[]>(initialPatients);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [clearance, setClearance] = useState("");
  const [funding, setFunding] = useState("");
  const [echoAlertOnly, setEchoAlertOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [deleteTarget, setDeleteTarget] = useState<PatientSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isFirstRender = useRef(true);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut: "/" focuses search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (document.activeElement?.tagName || "").toUpperCase()
        )
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const fetchPatients = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (clearance) params.set("clearance", clearance);
        if (funding) params.set("funding", funding);
        const res = await fetch(
          `/api/hospitals/${hospitalId}/patients?${params.toString()}`,
          { signal }
        );
        if (res.ok) {
          const data = await res.json();
          setPatients(data.patients || []);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          toast.error("Failed to refresh patient list.");
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [hospitalId, q, clearance, funding]
  );

  useEffect(() => {
    // Skip initial redundant fetch because server already provided initialPatients
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchPatients(controller.signal);
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fetchPatients]);

  const kpis = useMemo(() => {
    let fit = 0;
    let pending = 0;
    let echoAlerts = 0;
    for (const p of patients) {
      if (p.anestheticClearance === "APPROVED") fit += 1;
      else pending += 1;
      if (p.age !== null && p.age > 60 && !p.echoPerformed) echoAlerts += 1;
    }
    return { total: patients.length, fit, pending, echoAlerts };
  }, [patients]);

  const visiblePatients = useMemo(() => {
    if (!echoAlertOnly) return patients;
    return patients.filter((p) => p.age !== null && p.age > 60 && !p.echoPerformed);
  }, [patients, echoAlertOnly]);

  const hasActiveFilters = Boolean(q.trim() || clearance || funding || echoAlertOnly);

  function clearAllFilters() {
    setQ("");
    setClearance("");
    setFunding("");
    setEchoAlertOnly(false);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/hospitals/${hospitalId}/patients/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setPatients((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        toast.success(`Deleted "${deleteTarget.patientName}"`);
        setDeleteTarget(null);
      } else {
        toast.error("Could not delete patient profile.");
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {hospitalName}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {hospitalLocation ? `${hospitalLocation} • ` : ""}
            Preoperative Orthopedic Cases
          </p>
        </div>

        <Link
          href={`/hospitals/${hospitalId}/patients/new`}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-sm font-semibold shadow-sm hover:shadow transition"
        >
          <Plus className="w-4 h-4" /> Add Patient Profile
        </Link>
      </div>

      {/* KPI Triage Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={clearAllFilters}
          className={`text-left rounded-2xl border p-4 transition cursor-pointer ${
            !hasActiveFilters
              ? "bg-white border-[#16325c]/40 ring-2 ring-[#16325c]/10 shadow-xs"
              : "bg-white border-slate-200 hover:border-slate-300 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Cases</span>
            <Activity className="w-4 h-4 text-[#16325c]" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 font-mono">
            {kpis.total}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setEchoAlertOnly(false);
            setClearance((prev) => (prev === "APPROVED" ? "" : "APPROVED"));
          }}
          className={`text-left rounded-2xl border p-4 transition cursor-pointer ${
            clearance === "APPROVED" && !echoAlertOnly
              ? "bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-500/15 shadow-xs"
              : "bg-white border-slate-200 hover:border-emerald-300 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-emerald-700">
            <span>OR Ready (Fit)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-800 mt-1.5 font-mono">
            {kpis.fit}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setEchoAlertOnly(false);
            setClearance((prev) =>
              prev === "PENDING_NOT_FIT" ? "" : "PENDING_NOT_FIT"
            );
          }}
          className={`text-left rounded-2xl border p-4 transition cursor-pointer ${
            clearance === "PENDING_NOT_FIT" && !echoAlertOnly
              ? "bg-amber-50/70 border-amber-400 ring-2 ring-amber-500/15 shadow-xs"
              : "bg-white border-slate-200 hover:border-amber-300 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-amber-800">
            <span>Pending Clearance</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-900 mt-1.5 font-mono">
            {kpis.pending}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setEchoAlertOnly((prev) => !prev)}
          className={`text-left rounded-2xl border p-4 transition cursor-pointer ${
            echoAlertOnly
              ? "bg-red-50/80 border-red-400 ring-2 ring-red-500/15 shadow-xs"
              : "bg-white border-slate-200 hover:border-red-300 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-red-700">
            <span>Echo Alerts (&gt;60y)</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-red-700 mt-1.5 font-mono">
            {kpis.echoAlerts}
          </div>
        </button>
      </div>

      {/* Filters + View Toggle */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs flex flex-col lg:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search patient name, MRN, phone, or fracture... (Press /)"
            className="w-full pl-10 pr-8 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c] focus:border-transparent transition"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          <select
            value={clearance}
            onChange={(e) => setClearance(e.target.value)}
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#16325c]"
          >
            <option value="">All Anesthesia</option>
            <option value="APPROVED">Approved (Fit)</option>
            <option value="PENDING_NOT_FIT">Pending / Not Fit</option>
          </select>

          <select
            value={funding}
            onChange={(e) => setFunding(e.target.value)}
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#16325c]"
          >
            <option value="">All Funding</option>
            {FUNDING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label} ({opt.arabic})
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Reset
            </button>
          )}

          {/* Card / Table Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === "cards"
                  ? "bg-white text-[#16325c] shadow-xs"
                  : "text-slate-500 hover:text-slate-700"
              }`}
              title="Card view"
              aria-label="Card view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === "table"
                  ? "bg-white text-[#16325c] shadow-xs"
                  : "text-slate-500 hover:text-slate-700"
              }`}
              title="Compact table view"
              aria-label="Compact table view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Patient List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="h-5 w-44 rounded bg-slate-200 animate-pulse" />
                <div className="h-5 w-16 rounded bg-slate-100 animate-pulse" />
                <div className="h-5 w-24 rounded bg-slate-100 animate-pulse" />
              </div>
              <div className="h-4 w-2/3 rounded bg-slate-100 animate-pulse" />
              <div className="flex gap-2">
                <div className="h-6 w-28 rounded-full bg-slate-100 animate-pulse" />
                <div className="h-6 w-24 rounded-full bg-slate-100 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : visiblePatients.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <UserRound className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            {hasActiveFilters
              ? "No patients match your current filters."
              : "No patient profiles yet."}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              Clear All Filters
            </button>
          ) : (
            <Link
              href={`/hospitals/${hospitalId}/patients/new`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-sm font-semibold transition"
            >
              <Plus className="w-4 h-4" /> Create First Patient Profile
            </Link>
          )}
        </div>
      ) : viewMode === "table" ? (
        /* Compact Ward Table View */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Patient / MRN</th>
                <th className="py-3 px-4">Fracture</th>
                <th className="py-3 px-4">Anesthesia</th>
                <th className="py-3 px-4">Readiness</th>
                <th className="py-3 px-4">Funding</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visiblePatients.map((p) => {
                const readiness = computeReadiness(p);
                return (
                  <tr
                    key={p.id}
                    className="hover:bg-sky-50/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <Link
                        href={`/hospitals/${hospitalId}/patients/${p.id}`}
                        className="font-bold text-[#16325c] hover:underline block"
                      >
                        {p.patientName}
                      </Link>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                        {p.age !== null && <span>{p.age}y</span>}
                        {p.mrnId && (
                          <span className="font-mono">{p.mrnId}</span>
                        )}
                        {readiness.echoRequired && (
                          <span className="text-red-600 font-semibold">
                            • Echo Req
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p className="text-slate-700 line-clamp-1">
                        {p.fractureDescription || "—"}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {p.anestheticClearance === "APPROVED" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Fit
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                          <Clock className="w-3 h-3" /> Pending
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              readiness.pct === 100
                                ? "bg-emerald-500"
                                : readiness.pct >= 60
                                ? "bg-sky-500"
                                : "bg-amber-500"
                            }`}
                            style={{ width: `${readiness.pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono text-slate-600">
                          {readiness.done}/{readiness.total}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600">
                      {p.fundingStatus ? FUNDING_LABELS[p.fundingStatus] : "—"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/hospitals/${hospitalId}/patients/${p.id}`}
                          className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#16325c] text-xs font-semibold transition"
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                          title="Delete patient"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Rich Clinical Card View */
        <div className="grid grid-cols-1 gap-3">
          {visiblePatients.map((p) => {
            const readiness = computeReadiness(p);
            return (
              <div
                key={p.id}
                className="group bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs hover:border-sky-300 hover:shadow-sm transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      href={`/hospitals/${hospitalId}/patients/${p.id}`}
                      className="text-base font-bold text-[#16325c] group-hover:text-sky-800 hover:underline"
                    >
                      {p.patientName}
                    </Link>
                    {p.age !== null && (
                      <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                        {p.age} yrs
                      </span>
                    )}
                    {p.mrnId && (
                      <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                        MRN: {p.mrnId}
                      </span>
                    )}
                    {p.limbDominance && (
                      <span className="text-xs px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 font-medium">
                        {p.limbDominance === "RIGHT" ? "Right" : "Left"}
                      </span>
                    )}
                  </div>

                  {p.fractureDescription && (
                    <p className="text-sm text-slate-700 line-clamp-1">
                      {p.fractureDescription}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {p.anestheticClearance === "APPROVED" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Anesthesia Fit
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        <Clock className="w-3.5 h-3.5" /> Anesthesia Pending
                      </span>
                    )}

                    {p.fundingStatus && (
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                        {FUNDING_LABELS[p.fundingStatus]}
                      </span>
                    )}

                    {readiness.echoRequired && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                        <AlertTriangle className="w-3.5 h-3.5" /> Echo Required
                        (&gt;60y)
                      </span>
                    )}

                    {p.virologyChecked && p.virologyOptions.length > 0 && (
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                        Virology: {p.virologyOptions.join(", ")}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <FileStack className="w-3.5 h-3.5" /> {p.attachmentCount}{" "}
                      files
                    </span>
                  </div>
                </div>

                {/* Readiness + Actions */}
                <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center justify-between lg:justify-end gap-3 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-28">
                      <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                        <span>Pre-Op</span>
                        <span className="font-mono font-semibold text-slate-700">
                          {readiness.done}/{readiness.total}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            readiness.pct === 100
                              ? "bg-emerald-500"
                              : readiness.pct >= 60
                              ? "bg-sky-600"
                              : "bg-amber-500"
                          }`}
                          style={{ width: `${readiness.pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-xs text-slate-500 sm:text-right border-l border-slate-100 pl-3">
                      <div className="truncate max-w-[130px]">
                        {p.createdByName}
                      </div>
                      {p.dateOfAdmission && (
                        <div className="font-mono text-[11px]">
                          Adm: {p.dateOfAdmission}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <Link
                      href={`/hospitals/${hospitalId}/patients/${p.id}`}
                      className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#16325c] text-xs font-semibold transition"
                    >
                      Open Profile
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                      title="Delete patient"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete patient profile?"
        description={
          deleteTarget
            ? `This will remove "${deleteTarget.patientName}" from the active hospital workspace. This action is logged in the audit trail.`
            : ""
        }
        confirmLabel="Delete Profile"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
