import Link from "next/link";
import { Stethoscope } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f7fb] px-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-sky-50 text-[#16325c] flex items-center justify-center mx-auto">
          <Stethoscope className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-mono font-semibold uppercase tracking-wider text-sky-700">
            404 — Page Not Found
          </p>
          <h1 className="text-xl font-bold text-slate-900">
            Record or page could not be found
          </h1>
          <p className="text-sm text-slate-600">
            The patient profile or workspace link may have been moved or removed.
          </p>
        </div>
        <Link
          href="/hospitals"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-sm font-semibold transition"
        >
          Return to Hospitals
        </Link>
      </div>
    </div>
  );
}
