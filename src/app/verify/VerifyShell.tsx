import type { ReactNode } from "react";
import { Stethoscope } from "lucide-react";

export function VerifyShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-slate-50 py-6 sm:py-10 px-4">
      <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <header className="bg-[#16325c] text-white px-5 py-4 flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <Stethoscope className="w-5 h-5 text-sky-200" />
          </span>
          <div>
            <h1 className="text-base font-bold">Document verification</h1>
            <p className="text-xs text-sky-200">NemrSurgeries</p>
          </div>
        </header>
        <div className="p-5 sm:p-6 space-y-5">{children}</div>
      </div>
    </main>
  );
}
