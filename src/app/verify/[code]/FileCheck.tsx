"use client";

import { useState } from "react";
import { CircleAlert, CircleCheck, FileSearch } from "lucide-react";

type Result = "match" | "different" | "error";

/** Compares a PDF with the issued original. The file never leaves the device. */
export function FileCheck({ sha256 }: { sha256: string }) {
  const [result, setResult] = useState<Result | null>(null);

  async function check(file: File) {
    setResult(null);
    try {
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      const hex = Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0")
      ).join("");
      setResult(hex === sha256 ? "match" : "different");
    } catch {
      setResult("error");
    }
  }

  return (
    <section className="space-y-3 border-t border-slate-200 pt-5">
      <div>
        <h2 className="text-sm font-bold text-slate-900">Have the PDF file?</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Check that nothing in it was changed. The file stays on your device.
        </p>
      </div>
      <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#16325c] text-sm font-semibold transition cursor-pointer focus-within:ring-2 focus-within:ring-sky-500">
        <FileSearch className="w-4 h-4" />
        Choose PDF
        <input
          type="file"
          accept="application/pdf"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void check(file);
          }}
        />
      </label>
      <div role="status">
        {result === "match" && (
          <p className="flex gap-2 text-sm font-semibold text-emerald-700">
            <CircleCheck className="w-5 h-5 shrink-0" />
            This is the exact file NemrSurgeries issued. Nothing was changed.
          </p>
        )}
        {result === "different" && (
          <p className="flex gap-2 text-sm font-semibold text-red-700">
            <CircleAlert className="w-5 h-5 shrink-0" />
            This is not the exact file issued with this code. It was edited or
            re-saved, or it is another document. Ask the hospital for a new copy.
          </p>
        )}
        {result === "error" && (
          <p className="text-sm text-red-700">
            The file could not be read. Please try again.
          </p>
        )}
      </div>
    </section>
  );
}
