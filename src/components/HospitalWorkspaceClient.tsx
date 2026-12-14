"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileStack,
  LayoutGrid,
  List,
  Plus,
  Printer,
  Search,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { CaseStatus } from "@/db/schema";
import {
  CASE_STATUS_META,
  CASE_STATUS_OPTIONS,
  formatDoctorCaseRole,
  FUNDING_LABELS,
  FUNDING_OPTIONS,
} from "@/lib/constants";
import type { PatientSummary } from "@/lib/patients-query";
import { computeReadiness, isEchoRequired } from "@/lib/readiness";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CustomSelect } from "@/components/CustomSelect";
import { HospitalLocationLink } from "@/components/HospitalLocationLink";
import { UserAvatar } from "@/components/UserAvatar";

export function HospitalWorkspaceClient({
  hospitalId,
  hospitalSlug,
  hospitalName,
  hospitalLocation,
  canManageTrash = false,
  initialPatients,
}: {
  hospitalId: string;
  hospitalSlug: string;
  hospitalName: string;
  hospitalLocation: string | null;
  canManageTrash?: boolean;
  initialPatients: PatientSummary[];
}) {
  const [patients, setPatients] = useState<PatientSummary[]>(initialPatients);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "ready" | "pending">("");
  const [caseStatusFilter, setCaseStatusFilter] = useState<CaseStatus | "">("");
  const [sortBy, setSortBy] = useState<
    "updated" | "or_date" | "admission" | "name"
  >("updated");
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
    [hospitalId, q, funding]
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
    let ready = 0;
    let pending = 0;
    let echoAlerts = 0;
    for (const p of patients) {
      if (computeReadiness(p).ready) ready += 1;
      else pending += 1;
      if (isEchoRequired(p.age) && !p.echoPerformed) echoAlerts += 1;
    }
    return { total: patients.length, ready, pending, echoAlerts };
  }, [patients]);

  const visiblePatients = useMemo(() => {
    const filtered = patients.filter((p) => {
      if (echoAlertOnly && !(isEchoRequired(p.age) && !p.echoPerformed)) {
        return false;
      }
      if (caseStatusFilter && p.caseStatus !== caseStatusFilter) {
        return false;
      }
      if (statusFilter) {
        const ready = computeReadiness(p).ready;
        if (statusFilter === "ready" && !ready) return false;
        if (statusFilter === "pending" && ready) return false;
      }
      return true;
    });

    if (sortBy === "updated") return filtered;

    return [...filtered].sort((a, b) => {
      if (sortBy === "name") {
        return a.patientName.localeCompare(b.patientName);
      }
      if (sortBy === "or_date") {
        const aDate = a.scheduledSurgeryDate || "9999-12-31";
        const bDate = b.scheduledSurgeryDate || "9999-12-31";
        return aDate.localeCompare(bDate);
      }
      // admission (newest first)
      const aAdm = a.dateOfAdmission || "";
      const bAdm = b.dateOfAdmission || "";
      return bAdm.localeCompare(aAdm);
    });
  }, [patients, statusFilter, caseStatusFilter, echoAlertOnly, sortBy]);

  const hasActiveFilters = Boolean(
    q.trim() || statusFilter || caseStatusFilter || funding || echoAlertOnly || sortBy !== "updated"
  );

  function clearAllFilters() {
    setQ("");
    setStatusFilter("");
    setCaseStatusFilter("");
    setSortBy("updated");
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
    <div className="space-y-4">
      {/* Minimal Header matching Admin Dashboard */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
              {hospitalName}
            </h1>
            {hospitalLocation && (
              <HospitalLocationLink location={hospitalLocation} className="mt-0.5" />
            )}
          </div>
          <div className="sm:hidden flex items-center gap-1.5 shrink-0">
            <Link
              href={`/hospitals/${hospitalSlug}/team`}
              title="Hospital Team Directory"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5 text-[#16325c]" /> Team
            </Link>
            {canManageTrash && (
              <Link
                href={`/hospitals/${hospitalSlug}/trash`}
                title="Recently Deleted Patients"
                className="inline-flex items-center justify-center p-1.5 rounded-xl bg-white hover:bg-red-50 text-slate-600 hover:text-red-700 border border-slate-200 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Link>
            )}
            <Link
              href={`/hospitals/${hospitalSlug}/patients/new`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-xs font-semibold transition whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add Patient
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Compact Segmented Status Filter Bar */}
          <div className="no-scrollbar flex flex-1 sm:flex-none items-center gap-1 rounded-xl bg-white p-1 border border-slate-200 shadow-xs overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => {
                setStatusFilter("");
                setEchoAlertOnly(false);
              }}
              className={`shrink-0 inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                !statusFilter && !echoAlertOnly
                  ? "bg-[#16325c] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              All ({kpis.total})
            </button>
            <button
              type="button"
              onClick={() => {
                setEchoAlertOnly(false);
                setStatusFilter((prev) => (prev === "ready" ? "" : "ready"));
              }}
              className={`shrink-0 inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                statusFilter === "ready" && !echoAlertOnly
                  ? "bg-[#16325c] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span className="sm:hidden">Ready</span>
              <span className="hidden sm:inline">Ready for OR</span> ({kpis.ready})
            </button>
            <button
              type="button"
              onClick={() => {
                setEchoAlertOnly(false);
                setStatusFilter((prev) => (prev === "pending" ? "" : "pending"));
              }}
              className={`shrink-0 inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                statusFilter === "pending" && !echoAlertOnly
                  ? "bg-[#16325c] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Not Ready ({kpis.pending})
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter("");
                setEchoAlertOnly((prev) => !prev);
              }}
              className={`shrink-0 inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                echoAlertOnly
                  ? "bg-red-600 text-white"
                  : kpis.echoAlerts > 0
                  ? "text-red-600 hover:bg-red-50"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {kpis.echoAlerts > 0 && (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              Echo<span className="hidden sm:inline"> &gt;60y</span> ({kpis.echoAlerts})
            </button>
          </div>

          <Link
            href={`/schedule?hospital=${hospitalId}`}
            title="Hospital OR Schedule"
            className="hidden sm:inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-sm font-semibold shadow-xs transition whitespace-nowrap"
          >
            <CalendarClock className="w-4 h-4 text-[#16325c] shrink-0" /> OR List
          </Link>

          <Link
            href={`/hospitals/${hospitalSlug}/team`}
            title="Hospital Team Directory"
            className="hidden sm:inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-sm font-semibold shadow-xs transition whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-[#16325c] shrink-0" /> Team
          </Link>

          {canManageTrash && (
            <Link
              href={`/hospitals/${hospitalSlug}/trash`}
              title="Recently Deleted Patients"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-200 text-sm font-semibold shadow-xs transition whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4 shrink-0" /> Trash
            </Link>
          )}

          <Link
            href={`/hospitals/${hospitalSlug}/patients/new`}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-sm font-semibold shadow-xs transition whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" /> Add Patient
          </Link>
        </div>
      </div>

      {/* Lightweight Search + Funding + View Toggle Row */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs flex flex-col sm:flex-row gap-2.5">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search patients, MRN, phone, or fracture..."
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

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
          <CustomSelect
            value={caseStatusFilter}
            onChange={(v) => setCaseStatusFilter(v as CaseStatus | "")}
            placeholder="All Statuses"
            className="flex-1 min-w-[130px] sm:w-44 sm:flex-none"
            options={[
              { value: "", label: "All Statuses" },
              ...CASE_STATUS_OPTIONS.map((opt) => ({
                value: opt.value,
                label: opt.label,
              })),
            ]}
          />

          <CustomSelect
            value={funding}
            onChange={setFunding}
            placeholder="All Funding"
            className="flex-1 min-w-[130px] sm:w-44 sm:flex-none"
            options={[
              { value: "", label: "All Funding" },
              ...FUNDING_OPTIONS.map((opt) => ({
                value: opt.value,
                label: opt.label,
                sublabel: opt.arabic,
              })),
            ]}
          />

          <CustomSelect
            value={sortBy}
            onChange={(v) =>
              setSortBy(v as "updated" | "or_date" | "admission" | "name")
            }
            placeholder="Sort"
            className="flex-1 min-w-[130px] sm:w-40 sm:flex-none"
            options={[
              { value: "updated", label: "Recently Updated" },
              { value: "or_date", label: "Scheduled OR Date" },
              { value: "admission", label: "Admission Date" },
              { value: "name", label: "Name (A–Z)" },
            ]}
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" /> Reset
            </button>
          )}

          {/* Card / Table Toggle (Tablets & Desktops) */}
          <div className="hidden sm:inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50 shrink-0">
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
              href={`/hospitals/${hospitalSlug}/patients/new`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-sm font-semibold transition"
            >
              <Plus className="w-4 h-4" /> Create First Patient Profile
            </Link>
          )}
        </div>
      ) : viewMode === "table" ? (
        /* Compact Ward Table View */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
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
                        href={`/hospitals/${hospitalSlug}/patients/${p.slug || p.id}`}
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
                        {p.caseStatus && p.caseStatus !== "PRE_OP" && (
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.2 rounded-full border ${
                              CASE_STATUS_META[p.caseStatus]?.badgeClass ?? ""
                            }`}
                          >
                            {CASE_STATUS_META[p.caseStatus]?.label}
                          </span>
                        )}
                        {p.scheduledSurgeryDate && (
                          <span className="text-[11px] text-sky-700 font-medium">
                            • OR {p.scheduledSurgeryDate}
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
                      <div
                        className="flex items-center gap-2"
                        title={
                          readiness.ready
                            ? "Ready for OR"
                            : `Missing: ${readiness.missing.map((m) => m.message).join("; ")}`
                        }
                      >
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
                      {!readiness.ready && (
                        <div className="text-[11px] text-amber-800 mt-0.5 truncate max-w-[180px]">
                          {readiness.missing.map((m) => m.short).join(", ")}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600">
                      {p.fundingStatus ? FUNDING_LABELS[p.fundingStatus] : "—"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/hospitals/${hospitalSlug}/patients/${p.slug || p.id}`}
                          className="px-3 py-1.5 rounded-lg bg-[#16325c] hover:bg-[#1e4278] text-white text-xs font-semibold transition"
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
                      href={`/hospitals/${hospitalSlug}/patients/${p.slug || p.id}`}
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
                    {p.caseStatus && p.caseStatus !== "PRE_OP" && (
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                          CASE_STATUS_META[p.caseStatus]?.badgeClass ?? ""
                        }`}
                      >
                        {CASE_STATUS_META[p.caseStatus]?.label}
                      </span>
                    )}
                    {p.scheduledSurgeryDate && (
                      <span className="text-xs px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 font-semibold">
                        OR: {p.scheduledSurgeryDate}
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

                  {readiness.ready ? (
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Ready for OR
                    </p>
                  ) : (
                    <p className="text-xs text-amber-800">
                      <span className="font-semibold">Missing:</span>{" "}
                      {readiness.missing.map((m) => m.short).join(" · ")}
                    </p>
                  )}
                </div>

                {/* Readiness + Actions */}
                <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center justify-between lg:justify-end gap-3 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-28"
                      title={
                        readiness.ready
                          ? "Ready for OR"
                          : `Missing: ${readiness.missing.map((m) => m.message).join("; ")}`
                      }
                    >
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

                    <div className="flex items-center gap-2.5 border-l border-slate-100 pl-3">
                      <UserAvatar
                        fullName={p.createdByName}
                        avatarUrl={p.createdByAvatarUrl}
                        avatarColor={p.createdByAvatarColor}
                        className="w-7 h-7 rounded-lg text-[10px]"
                      />
                      <div className="text-xs text-slate-500">
                        <div className="truncate max-w-[150px] font-medium text-slate-700">
                          {p.createdByName}
                        </div>
                        {formatDoctorCaseRole(p.doctorRole, p.doctorRoleOther) && (
                          <div className="text-[11px] text-[#16325c] font-semibold truncate max-w-[150px]">
                            {formatDoctorCaseRole(p.doctorRole, p.doctorRoleOther)}
                          </div>
                        )}
                        {p.dateOfAdmission && (
                          <div className="font-mono text-[11px]">
                            Adm: {p.dateOfAdmission}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5">
                    <Link
                      href={`/hospitals/${hospitalSlug}/patients/${p.slug || p.id}`}
                      className="flex-1 sm:flex-none text-center px-3.5 py-2 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-xs font-semibold transition shadow-2xs"
                    >
                      Open Profile
                    </Link>
                    <Link
                      href={`/hospitals/${hospitalSlug}/patients/${p.slug || p.id}/print`}
                      target="_blank"
                      className="p-2 rounded-xl text-slate-500 hover:text-[#16325c] hover:bg-slate-100 transition"
                      title="Print Pre-Op Paper PDF"
                      aria-label="Print Pre-Op Paper PDF"
                    >
                      <Printer className="w-4 h-4" />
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
