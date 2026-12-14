"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  Printer,
  Search,
  Stethoscope,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { DoctorCaseRole } from "@/db/schema";
import {
  DOCTOR_CASE_ROLE_LABELS,
  DOCTOR_CASE_ROLE_OPTIONS,
  formatDoctorCaseRole,
} from "@/lib/constants";
import { filterLogbookCases, type LogbookCaseItem } from "@/lib/logbook-query";
import { computeReadiness } from "@/lib/readiness";

interface HospitalOption {
  id: string;
  name: string;
  slug: string | null;
}

export function MyCasesClient({
  initialCases,
  hospitals,
  userFullName,
}: {
  initialCases: LogbookCaseItem[];
  hospitals: HospitalOption[];
  userFullName: string;
}) {
  const [q, setQ] = useState("");
  const [hospitalId, setHospitalId] = useState("");
  const [role, setRole] = useState<DoctorCaseRole | "">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Combine assigned hospitals + any hospitals present in the user's cases
  const hospitalOptions = useMemo(() => {
    const map = new Map<string, HospitalOption>();
    for (const h of hospitals) map.set(h.id, h);
    for (const c of initialCases) {
      if (!map.has(c.hospitalId)) {
        map.set(c.hospitalId, {
          id: c.hospitalId,
          name: c.hospitalName,
          slug: c.hospitalSlug,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [hospitals, initialCases]);

  const filtered = useMemo(
    () =>
      filterLogbookCases(initialCases, {
        q,
        hospitalId,
        role,
        fromDate,
        toDate,
      }),
    [initialCases, q, hospitalId, role, fromDate, toDate]
  );

  const stats = useMemo(() => {
    let ready = 0;
    let pending = 0;
    const byRole: Record<string, number> = {};
    const hospitalSet = new Set<string>();

    for (const c of filtered) {
      hospitalSet.add(c.hospitalId);
      if (computeReadiness(c).ready) ready += 1;
      else pending += 1;
      const key = c.doctorRole || "UNSPECIFIED";
      byRole[key] = (byRole[key] || 0) + 1;
    }

    const roleBreakdown = Object.entries(byRole)
      .map(([k, count]) => ({
        key: k,
        label:
          k === "UNSPECIFIED"
            ? "Role not set"
            : DOCTOR_CASE_ROLE_LABELS[k as DoctorCaseRole] ?? k,
        count,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      total: filtered.length,
      ready,
      pending,
      hospitalsCount: hospitalSet.size,
      roleBreakdown,
    };
  }, [filtered]);

  const hasActiveFilters = Boolean(
    q.trim() || hospitalId || role || fromDate || toDate
  );

  function clearFilters() {
    setQ("");
    setHospitalId("");
    setRole("");
    setFromDate("");
    setToDate("");
  }

  function handleExportCsv() {
    if (filtered.length === 0) {
      toast.info("No cases match the current filters to export.");
      return;
    }
    const params = new URLSearchParams({ format: "csv" });
    if (q.trim()) params.set("q", q.trim());
    if (hospitalId) params.set("hospitalId", hospitalId);
    if (role) params.set("role", role);
    if (fromDate) params.set("fromDate", fromDate);
    if (toDate) params.set("toDate", toDate);

    window.location.href = `/api/my-cases?${params.toString()}`;
    toast.success(`Exporting ${filtered.length} case(s) to CSV...`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-full mb-1.5">
            <ClipboardList className="w-3.5 h-3.5" />
            Personal Surgical Logbook
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            My Cases — {userFullName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            All orthopedic cases you created or updated across your assigned
            hospitals, ready to filter and export for your logbook.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16325c] hover:bg-[#1d4278] text-white text-sm font-semibold shadow-xs transition cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          Export CSV ({filtered.length})
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">Total Cases</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {stats.total}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Across {stats.hospitalsCount} hospital
            {stats.hospitalsCount === 1 ? "" : "s"}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Ready for OR
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-emerald-700 mt-1">
            {stats.ready}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats.total > 0
              ? `${Math.round((stats.ready / stats.total) * 100)}% of shown cases`
              : "0%"}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-semibold text-amber-700 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            Pre-Op Pending
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-amber-700 mt-1">
            {stats.pending}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Awaiting labs, clearance, or imaging
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1">
            <Stethoscope className="w-3.5 h-3.5 text-sky-600" />
            Top Role
          </div>
          <div className="text-base sm:text-lg font-bold text-slate-900 mt-1 truncate">
            {stats.roleBreakdown[0]?.label ?? "—"}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats.roleBreakdown[0]
              ? `${stats.roleBreakdown[0].count} case${
                  stats.roleBreakdown[0].count === 1 ? "" : "s"
                }`
              : "No cases logged yet"}
          </div>
        </div>
      </div>

      {/* Role Breakdown Pills */}
      {stats.roleBreakdown.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">
            By role:
          </span>
          {stats.roleBreakdown.map((item) => {
            const isSelectable = item.key !== "UNSPECIFIED";
            const active = isSelectable && role === item.key;
            return (
              <button
                key={item.key}
                type="button"
                disabled={!isSelectable}
                onClick={() => {
                  if (!isSelectable) return;
                  setRole((prev) =>
                    prev === item.key ? "" : (item.key as DoctorCaseRole)
                  );
                }}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border transition ${
                  active
                    ? "bg-[#16325c] text-white border-[#16325c]"
                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                } ${isSelectable ? "cursor-pointer" : "cursor-default opacity-75"}`}
              >
                <span>{item.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[11px] ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search patient, MRN, fracture, hospital..."
              className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
            />
          </div>

          <select
            value={hospitalId}
            onChange={(e) => setHospitalId(e.target.value)}
            aria-label="Filter by hospital"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
          >
            <option value="">All Hospitals</option>
            {hospitalOptions.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>

          <select
            value={role}
            onChange={(e) => setRole(e.target.value as DoctorCaseRole | "")}
            aria-label="Filter by surgical role"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
          >
            <option value="">All Roles</option>
            {DOCTOR_CASE_ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              title="From date"
              aria-label="From date"
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              title="To date"
              aria-label="To date"
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <span>
              Showing <strong className="text-slate-800">{filtered.length}</strong>{" "}
              of {initialCases.length} cases
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 font-semibold text-[#16325c] hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Cases List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            {initialCases.length === 0
              ? "No cases in your logbook yet."
              : "No cases match your filters."}
          </p>
          <p className="text-xs text-slate-500">
            {initialCases.length === 0
              ? "Cases you create or update in any hospital workspace will automatically appear here."
              : "Try clearing or adjusting your search filters."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4 font-semibold">Patient</th>
                    <th className="py-3 px-4 font-semibold">Hospital</th>
                    <th className="py-3 px-4 font-semibold">Fracture / Case</th>
                    <th className="py-3 px-4 font-semibold">Your Role</th>
                    <th className="py-3 px-4 font-semibold">Admission</th>
                    <th className="py-3 px-4 font-semibold">Readiness</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((item) => {
                    const readiness = computeReadiness(item);
                    const roleLabel = formatDoctorCaseRole(
                      item.doctorRole,
                      item.doctorRoleOther
                    );
                    const hospKey = item.hospitalSlug || item.hospitalId;
                    const patKey = item.slug || item.id;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/70 transition"
                      >
                        <td className="py-3.5 px-4">
                          <Link
                            href={`/hospitals/${hospKey}/patients/${patKey}`}
                            className="font-semibold text-slate-900 hover:text-[#16325c] hover:underline"
                          >
                            {item.patientName}
                          </Link>
                          <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                            {item.age !== null && <span>{item.age}y</span>}
                            {item.mrnId && (
                              <span className="font-mono">MRN {item.mrnId}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <Link
                            href={`/hospitals/${hospKey}`}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-[#16325c]"
                          >
                            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[160px]">
                              {item.hospitalName}
                            </span>
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 max-w-[240px]">
                          <p className="text-xs text-slate-700 line-clamp-2">
                            {item.fractureDescription || (
                              <span className="text-slate-400 italic">
                                Not specified
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          {roleLabel ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-800">
                              {roleLabel}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {item.dateOfAdmission || item.createdAt.slice(0, 10)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {readiness.ready ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                              <Clock className="w-3.5 h-3.5" />
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/hospitals/${hospKey}/patients/${patKey}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#16325c] bg-slate-100 hover:bg-slate-200 transition"
                            >
                              Open <ExternalLink className="w-3 h-3" />
                            </Link>
                            <Link
                              href={`/hospitals/${hospKey}/patients/${patKey}/print`}
                              title="Print Pre-Op PDF"
                              className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filtered.map((item) => {
              const readiness = computeReadiness(item);
              const roleLabel = formatDoctorCaseRole(
                item.doctorRole,
                item.doctorRoleOther
              );
              const hospKey = item.hospitalSlug || item.hospitalId;
              const patKey = item.slug || item.id;
              return (
                <Link
                  key={item.id}
                  href={`/hospitals/${hospKey}/patients/${patKey}`}
                  className="block bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {item.patientName}
                      </h3>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 mt-0.5">
                        <span>{item.hospitalName}</span>
                        {item.age !== null && <span>• {item.age}y</span>}
                        {item.mrnId && (
                          <span className="font-mono">• MRN {item.mrnId}</span>
                        )}
                      </div>
                    </div>
                    {readiness.ready ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 shrink-0">
                        <Clock className="w-3 h-3" />
                        Pending
                      </span>
                    )}
                  </div>

                  {item.fractureDescription && (
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {item.fractureDescription}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    {roleLabel ? (
                      <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 font-semibold">
                        {roleLabel}
                      </span>
                    ) : (
                      <span className="text-slate-400">Role not set</span>
                    )}
                    <span className="text-slate-500 inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {item.dateOfAdmission || item.createdAt.slice(0, 10)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
