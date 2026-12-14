"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Printer,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { CaseStatus } from "@/db/schema";
import { CASE_STATUS_META, formatDoctorCaseRole } from "@/lib/constants";
import { computeReadiness } from "@/lib/readiness";
import type { ScheduleCaseItem } from "@/lib/schedule-query";
import { UserAvatar } from "@/components/UserAvatar";

type TimeRange = "upcoming" | "today" | "week" | "past" | "all";

function getLocalIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatDayHeading(isoDate: string, today: string, tomorrow: string): string {
  try {
    const [y, m, d] = isoDate.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d);
    const formatted = new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(dateObj);
    if (isoDate === today) return `Today — ${formatted}`;
    if (isoDate === tomorrow) return `Tomorrow — ${formatted}`;
    return formatted;
  } catch {
    return isoDate;
  }
}

export function OrScheduleClient({
  initialCases,
  hospitals,
}: {
  initialCases: ScheduleCaseItem[];
  hospitals: { id: string; name: string; slug: string | null }[];
}) {
  const searchParams = useSearchParams();
  const initialHospital = searchParams.get("hospital") || "";

  const [cases, setCases] = useState<ScheduleCaseItem[]>(initialCases);
  const [hospitalFilter, setHospitalFilter] = useState(initialHospital);
  const [range, setRange] = useState<TimeRange>("upcoming");
  const [q, setQ] = useState("");

  // Inline scheduling / updating state
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [draftDate, setDraftDate] = useState("");

  const today = useMemo(() => getLocalIsoDate(0), []);
  const tomorrow = useMemo(() => getLocalIsoDate(1), []);
  const nextWeek = useMemo(() => getLocalIsoDate(7), []);

  // Filter by hospital & search first
  const scopedCases = useMemo(() => {
    const query = q.trim().toLowerCase();
    return cases.filter((c) => {
      if (hospitalFilter && c.hospitalId !== hospitalFilter) return false;
      if (!query) return true;
      const hay = [
        c.patientName,
        c.mrnId,
        c.fractureDescription,
        c.hospitalName,
        c.createdByName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(query);
    });
  }, [cases, hospitalFilter, q]);

  const scheduledAll = useMemo(
    () =>
      scopedCases
        .filter((c) => Boolean(c.scheduledSurgeryDate))
        .sort((a, b) =>
          (a.scheduledSurgeryDate || "").localeCompare(
            b.scheduledSurgeryDate || ""
          )
        ),
    [scopedCases]
  );

  const unscheduledReady = useMemo(
    () =>
      scopedCases.filter((c) => {
        if (c.scheduledSurgeryDate) return false;
        if (
          c.caseStatus === "OPERATED" ||
          c.caseStatus === "DISCHARGED" ||
          c.caseStatus === "CANCELLED"
        ) {
          return false;
        }
        return c.caseStatus === "READY_FOR_OR" || computeReadiness(c).ready;
      }),
    [scopedCases]
  );

  const kpis = useMemo(() => {
    let todayCount = 0;
    let weekCount = 0;
    let upcomingCount = 0;
    for (const c of scheduledAll) {
      const d = c.scheduledSurgeryDate!;
      if (d === today) todayCount += 1;
      if (d >= today && d <= nextWeek) weekCount += 1;
      if (d >= today) upcomingCount += 1;
    }
    return {
      today: todayCount,
      week: weekCount,
      upcoming: upcomingCount,
      unscheduledReady: unscheduledReady.length,
    };
  }, [scheduledAll, unscheduledReady.length, today, nextWeek]);

  const visibleScheduled = useMemo(() => {
    return scheduledAll.filter((c) => {
      const d = c.scheduledSurgeryDate!;
      if (range === "today") return d === today;
      if (range === "week") return d >= today && d <= nextWeek;
      if (range === "upcoming") return d >= today;
      if (range === "past") return d < today;
      return true;
    });
  }, [scheduledAll, range, today, nextWeek]);

  // Group visible scheduled cases by date
  const groupedByDate = useMemo(() => {
    const groups = new Map<string, ScheduleCaseItem[]>();
    for (const c of visibleScheduled) {
      const key = c.scheduledSurgeryDate!;
      const list = groups.get(key) ?? [];
      list.push(c);
      groups.set(key, list);
    }
    const entries = Array.from(groups.entries());
    if (range === "past") {
      entries.sort((a, b) => b[0].localeCompare(a[0]));
    }
    return entries;
  }, [visibleScheduled, range]);

  async function patchPatient(
    item: ScheduleCaseItem,
    payload: { scheduledSurgeryDate?: string | null; caseStatus?: CaseStatus },
    successMessage: string
  ) {
    setUpdatingId(item.id);
    try {
      const res = await fetch(
        `/api/hospitals/${item.hospitalId}/patients/${item.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update schedule.");
        return;
      }
      setCases((prev) =>
        prev.map((c) =>
          c.id === item.id
            ? {
                ...c,
                scheduledSurgeryDate:
                  payload.scheduledSurgeryDate !== undefined
                    ? payload.scheduledSurgeryDate
                    : c.scheduledSurgeryDate,
                caseStatus:
                  payload.caseStatus !== undefined
                    ? payload.caseStatus
                    : c.caseStatus,
              }
            : c
        )
      );
      setEditingDateId(null);
      setDraftDate("");
      toast.success(successMessage);
    } catch {
      toast.error("Network error while updating OR schedule.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-full mb-1.5">
            <CalendarClock className="w-3.5 h-3.5" />
            Operating Room List
          </div>
          <h1 className="text-2xl font-bold text-slate-900">OR Schedule</h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Upcoming orthopedic surgeries across your hospitals, pre-op
            readiness checks, and ready patients awaiting an OR slot.
          </p>
        </div>

        {/* Time Range Pills */}
        <div className="no-scrollbar inline-flex items-center gap-1 rounded-xl bg-white p-1 border border-slate-200 shadow-xs overflow-x-auto max-w-full self-start sm:self-auto">
          {(
            [
              { id: "upcoming", label: `Upcoming (${kpis.upcoming})` },
              { id: "today", label: `Today (${kpis.today})` },
              { id: "week", label: `7 Days (${kpis.week})` },
              { id: "past", label: "Past" },
              { id: "all", label: "All" },
            ] as { id: TimeRange; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setRange(t.id)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                range === t.id
                  ? "bg-[#16325c] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setRange("today")}
          className="text-left bg-white rounded-2xl border border-slate-200 hover:border-[#16325c] p-4 shadow-xs transition cursor-pointer"
        >
          <div className="text-xs font-semibold text-sky-700 flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5" /> Today&apos;s OR List
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {kpis.today}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{today}</div>
        </button>

        <button
          type="button"
          onClick={() => setRange("week")}
          className="text-left bg-white rounded-2xl border border-slate-200 hover:border-[#16325c] p-4 shadow-xs transition cursor-pointer"
        >
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#16325c]" /> Next 7 Days
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {kpis.week}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Scheduled this week
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRange("upcoming")}
          className="text-left bg-white rounded-2xl border border-slate-200 hover:border-[#16325c] p-4 shadow-xs transition cursor-pointer"
        >
          <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> Total Upcoming
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-emerald-700 mt-1">
            {kpis.upcoming}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Today &amp; future dates
          </div>
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-semibold text-amber-700 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Ready · Needs Date
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-amber-700 mt-1">
            {kpis.unscheduledReady}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Pre-op complete, unscheduled
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs flex flex-col sm:flex-row gap-2.5">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search patient, MRN, fracture, hospital, or doctor..."
            className="w-full pl-10 pr-8 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {hospitals.length > 1 && (
          <select
            value={hospitalFilter}
            onChange={(e) => setHospitalFilter(e.target.value)}
            aria-label="Filter by hospital"
            className="sm:w-56 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]"
          >
            <option value="">All Hospitals</option>
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Main Content Grid: Scheduled Timeline + Ready & Unscheduled Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 columns: Day-by-Day OR Timeline */}
        <div className="lg:col-span-2 space-y-5">
          {groupedByDate.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
              <Calendar className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                No surgeries scheduled in this time range.
              </p>
              <p className="text-xs text-slate-500">
                Assign a Scheduled OR Date on any patient profile or use the
                &ldquo;Ready · Needs Date&rdquo; panel to slot ready patients
                onto the schedule.
              </p>
            </div>
          ) : (
            groupedByDate.map(([dateKey, items]) => {
              const isToday = dateKey === today;
              return (
                <section key={dateKey} className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <h2
                      className={`text-sm font-bold flex items-center gap-2 ${
                        isToday ? "text-sky-700" : "text-slate-800"
                      }`}
                    >
                      <Calendar className="w-4 h-4 shrink-0" />
                      {formatDayHeading(dateKey, today, tomorrow)}
                    </h2>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                      {items.length} case{items.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {items.map((item) => {
                      const readiness = computeReadiness(item);
                      const hospKey = item.hospitalSlug || item.hospitalId;
                      const patKey = item.slug || item.id;
                      const roleLabel = formatDoctorCaseRole(
                        item.doctorRole,
                        item.doctorRoleOther
                      );
                      const isEditingDate = editingDateId === item.id;
                      const isBusy = updatingId === item.id;

                      return (
                        <div
                          key={item.id}
                          className={`bg-white rounded-2xl border p-4 shadow-xs space-y-3 ${
                            isToday
                              ? "border-sky-300 ring-1 ring-sky-200/60"
                              : "border-slate-200"
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="space-y-1.5 min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Link
                                  href={`/hospitals/${hospKey}/patients/${patKey}`}
                                  className="text-base font-bold text-[#16325c] hover:underline"
                                >
                                  {item.patientName}
                                </Link>
                                {item.age !== null && (
                                  <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                                    {item.age} yrs
                                  </span>
                                )}
                                {item.mrnId && (
                                  <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                    MRN {item.mrnId}
                                  </span>
                                )}
                                {item.limbDominance && (
                                  <span className="text-xs px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 font-medium">
                                    {item.limbDominance === "RIGHT"
                                      ? "Right"
                                      : "Left"}
                                  </span>
                                )}
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                    CASE_STATUS_META[item.caseStatus]
                                      ?.badgeClass ?? ""
                                  }`}
                                >
                                  {CASE_STATUS_META[item.caseStatus]?.label}
                                </span>
                              </div>

                              {item.fractureDescription && (
                                <p className="text-xs sm:text-sm text-slate-700 line-clamp-2">
                                  {item.fractureDescription}
                                </p>
                              )}

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                                <Link
                                  href={`/hospitals/${hospKey}`}
                                  className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-[#16325c]"
                                >
                                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                                  {item.hospitalName}
                                </Link>
                                <span className="inline-flex items-center gap-1.5">
                                  <UserAvatar
                                    fullName={item.createdByName}
                                    avatarUrl={item.createdByAvatarUrl}
                                    avatarColor={item.createdByAvatarColor}
                                    className="w-5 h-5 rounded-md text-[9px]"
                                  />
                                  <span>{item.createdByName}</span>
                                  {roleLabel && (
                                    <span className="text-[#16325c] font-semibold">
                                      ({roleLabel})
                                    </span>
                                  )}
                                </span>
                              </div>
                            </div>

                            {/* Pre-Op Readiness Indicator */}
                            <div className="shrink-0">
                              {readiness.ready ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Pre-Op Ready
                                </span>
                              ) : (
                                <span
                                  title={`Missing: ${readiness.missing
                                    .map((m) => m.message)
                                    .join("; ")}`}
                                  className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200"
                                >
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  {readiness.done}/{readiness.total} Pre-Op
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Action Footer */}
                          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                            {isEditingDate ? (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <input
                                  type="date"
                                  value={draftDate}
                                  onChange={(e) => setDraftDate(e.target.value)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                                />
                                <button
                                  type="button"
                                  disabled={isBusy || !draftDate}
                                  onClick={() =>
                                    patchPatient(
                                      item,
                                      { scheduledSurgeryDate: draftDate },
                                      `Rescheduled "${item.patientName}" to ${draftDate}.`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#16325c] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Check className="w-3 h-3" />
                                  )}
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDateId(null);
                                    setDraftDate("");
                                  }}
                                  className="px-2 py-1.5 rounded-lg text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {item.caseStatus !== "OPERATED" &&
                                  item.caseStatus !== "DISCHARGED" && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        patchPatient(
                                          item,
                                          { caseStatus: "OPERATED" },
                                          `Marked "${item.patientName}" as Operated.`
                                        )
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                                    >
                                      {isBusy ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      )}
                                      Mark Operated
                                    </button>
                                  )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDateId(item.id);
                                    setDraftDate(
                                      item.scheduledSurgeryDate || today
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                                >
                                  <Calendar className="w-3.5 h-3.5" />
                                  Reschedule
                                </button>
                              </div>
                            )}

                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/hospitals/${hospKey}/patients/${patKey}/print`}
                                target="_blank"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700"
                                title="Print Pre-Op Paper PDF"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">PDF</span>
                              </Link>
                              <Link
                                href={`/hospitals/${hospKey}/patients/${patKey}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16325c] hover:bg-[#1e4278] text-white text-xs font-semibold transition"
                              >
                                Open <ExternalLink className="w-3 h-3" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Right column: Ready for OR (Needs Date) Queue */}
        <aside className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3.5 bg-[#16325c]/5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Ready for OR · Needs Date
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Pre-op checks complete — pick a date to schedule.
              </p>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 shrink-0">
              {unscheduledReady.length}
            </span>
          </div>

          {unscheduledReady.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              All pre-op ready patients already have a scheduled OR date!
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {unscheduledReady.map((item) => {
                const hospKey = item.hospitalSlug || item.hospitalId;
                const patKey = item.slug || item.id;
                const isEditing = editingDateId === item.id;
                const isBusy = updatingId === item.id;

                return (
                  <div key={item.id} className="p-4 space-y-2.5">
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/hospitals/${hospKey}/patients/${patKey}`}
                          className="text-sm font-bold text-slate-900 hover:text-[#16325c] hover:underline truncate"
                        >
                          {item.patientName}
                        </Link>
                        {item.age !== null && (
                          <span className="text-[11px] text-slate-500 shrink-0">
                            {item.age}y
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {item.hospitalName}
                        {item.mrnId ? ` • MRN ${item.mrnId}` : ""}
                      </div>
                      {item.fractureDescription && (
                        <p className="text-xs text-slate-600 line-clamp-2 pt-0.5">
                          {item.fractureDescription}
                        </p>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="date"
                          value={draftDate}
                          onChange={(e) => setDraftDate(e.target.value)}
                          className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          disabled={isBusy || !draftDate}
                          onClick={() =>
                            patchPatient(
                              item,
                              {
                                scheduledSurgeryDate: draftDate,
                                caseStatus: "READY_FOR_OR",
                              },
                              `Scheduled "${item.patientName}" for ${draftDate}.`
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#16325c] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            "Save"
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDateId(null);
                            setDraftDate("");
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDateId(item.id);
                          setDraftDate(tomorrow);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#16325c] border border-sky-200 text-xs font-semibold transition cursor-pointer"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        Schedule OR Date
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
