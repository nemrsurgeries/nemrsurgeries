"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";

export interface DeletedPatientItem {
  id: string;
  patientName: string;
  age: number | null;
  mrnId: string | null;
  fractureDescription: string | null;
  deletedAt: string | null;
  deletedByName: string;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HospitalTrashClient({
  hospitalId,
  hospitalSlug,
  hospitalName,
  initialDeleted,
}: {
  hospitalId: string;
  hospitalSlug: string;
  hospitalName: string;
  initialDeleted: DeletedPatientItem[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<DeletedPatientItem[]>(initialDeleted);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  async function handleRestore(item: DeletedPatientItem) {
    setRestoringId(item.id);
    try {
      const res = await fetch(`/api/hospitals/${hospitalId}/trash`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: item.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not restore patient.");
        return;
      }
      setItems((prev) => prev.filter((p) => p.id !== item.id));
      toast.success(`Restored "${item.patientName}" to active workspace.`);
      router.refresh();
    } catch {
      toast.error("Network error while restoring patient.");
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link
          href={`/hospitals/${hospitalSlug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16325c] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to {hospitalName}
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <Trash2 className="w-6 h-6 text-red-600 shrink-0" />
          Recently Deleted Patients
        </h1>
        <p className="text-xs sm:text-sm text-slate-600">
          Supervisors and Super Admins can restore soft-deleted patient profiles
          back to the active hospital workspace.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <Trash2 className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">Trash is empty.</p>
          <p className="text-xs text-slate-500">
            No deleted patient profiles in {hospitalName}.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs divide-y divide-slate-100">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    {item.patientName}
                  </h2>
                  {item.age !== null && (
                    <span className="text-xs text-slate-500">{item.age}y</span>
                  )}
                  {item.mrnId && (
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      MRN {item.mrnId}
                    </span>
                  )}
                </div>
                {item.fractureDescription && (
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {item.fractureDescription}
                  </p>
                )}
                <p className="text-[11px] text-slate-400">
                  Deleted by <span className="font-medium text-slate-600">{item.deletedByName}</span>{" "}
                  on {formatDateTime(item.deletedAt)}
                </p>
              </div>

              <button
                type="button"
                disabled={restoringId === item.id}
                onClick={() => handleRestore(item)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50 shrink-0"
              >
                {restoringId === item.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RotateCcw className="w-4 h-4" />
                )}
                Restore Patient
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
