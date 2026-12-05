"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileStack,
  Plus,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
import { FUNDING_LABELS, FUNDING_OPTIONS } from "@/lib/constants";
import type { AnestheticClearance, FundingStatus } from "@/db/schema";

interface PatientSummary {
  id: string;
  patientName: string;
  age: number | null;
  phoneNo: string | null;
  mrnId: string | null;
  limbDominance: "RIGHT" | "LEFT" | null;
  dateOfAdmission: string | null;
  fractureDescription: string | null;
  diabetesStatus: "NON_DIABETIC" | "DIABETIC" | null;
  virologyChecked: boolean;
  virologyOptions: string[];
  echoPerformed: boolean;
  anestheticClearance: AnestheticClearance | null;
  fundingStatus: FundingStatus | null;
  createdByName: string;
  attachmentCount: number;
  updatedAt: string;
}

export function HospitalWorkspaceClient({
  hospitalId,
  hospitalName,
  hospitalLocation,
}: {
  hospitalId: string;
  hospitalName: string;
  hospitalLocation: string | null;
}) {
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [clearance, setClearance] = useState("");
  const [funding, setFunding] = useState("");

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (clearance) params.set("clearance", clearance);
      if (funding) params.set("funding", funding);
      const res = await fetch(
        `/api/hospitals/${hospitalId}/patients?${params.toString()}`
      );
      if (res.ok) {
        const data = await res.json();
        setPatients(data.patients || []);
      }
    } finally {
      setLoading(false);
    }
  }, [hospitalId, q, clearance, funding]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchPatients();
    }, 200);
    return () => clearTimeout(t);
  }, [fetchPatients]);

  async function handleDelete(p: PatientSummary) {
    if (!confirm(`Delete patient profile for "${p.patientName}"?`)) return;
    const res = await fetch(`/api/hospitals/${hospitalId}/patients/${p.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      fetchPatients();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{hospitalName}</h1>
          <p className="text-sm text-slate-600">
            {hospitalLocation ? `${hospitalLocation} • ` : ""}
            Preoperative Patient Profiles ({patients.length})
          </p>
        </div>

        <Link
          href={`/hospitals/${hospitalId}/patients/new`}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-sm font-semibold shadow-xs transition"
        >
          <Plus className="w-4 h-4" /> Add Patient Profile
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by patient name, MRN, phone, or fracture..."
            className="w-full pl-10 pr-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c]"
          />
        </div>

        <select
          value={clearance}
          onChange={(e) => setClearance(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#16325c]"
        >
          <option value="">All Anesthesia Status</option>
          <option value="APPROVED">Approved (Fit)</option>
          <option value="PENDING_NOT_FIT">Pending / Not Fit</option>
        </select>

        <select
          value={funding}
          onChange={(e) => setFunding(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#16325c]"
        >
          <option value="">All Funding Status</option>
          {FUNDING_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label} ({opt.arabic})
            </option>
          ))}
        </select>
      </div>

      {/* Patient Cards */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading patient profiles...
        </div>
      ) : patients.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <UserRound className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-700">
            No patient profiles found.
          </p>
          <Link
            href={`/hospitals/${hospitalId}/patients/new`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#16325c] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Create First Patient Profile
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {patients.map((p) => {
            const echoRequiredWarning =
              p.age !== null && p.age > 60 && !p.echoPerformed;
            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs hover:border-sky-300 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      href={`/hospitals/${hospitalId}/patients/${p.id}`}
                      className="text-base font-bold text-[#16325c] hover:underline"
                    >
                      {p.patientName}
                    </Link>
                    {p.age !== null && (
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {p.age} yrs
                      </span>
                    )}
                    {p.mrnId && (
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        MRN: {p.mrnId}
                      </span>
                    )}
                    {p.limbDominance && (
                      <span className="text-xs px-2 py-0.5 rounded bg-sky-50 text-sky-800">
                        {p.limbDominance === "RIGHT" ? "Right" : "Left"}
                      </span>
                    )}
                  </div>

                  {p.fractureDescription && (
                    <p className="text-sm text-slate-700 line-clamp-1">
                      {p.fractureDescription}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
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
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {FUNDING_LABELS[p.fundingStatus]}
                      </span>
                    )}

                    {echoRequiredWarning && (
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

                <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                  <div className="text-xs text-slate-500 lg:text-right">
                    <div>Added by {p.createdByName}</div>
                    {p.dateOfAdmission && <div>Adm: {p.dateOfAdmission}</div>}
                  </div>
                  <Link
                    href={`/hospitals/${hospitalId}/patients/${p.id}`}
                    className="px-3.5 py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#16325c] text-xs font-semibold transition"
                  >
                    Open Profile
                  </Link>
                  <button
                    onClick={() => handleDelete(p)}
                    className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Delete patient"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
