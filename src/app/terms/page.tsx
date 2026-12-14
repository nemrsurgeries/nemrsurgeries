import Link from "next/link";
import { Stethoscope } from "lucide-react";

export const metadata = {
  title: "Terms of Service — NemrSurgeries",
  description: "Terms of service for NemrSurgeries clinical workflow platform.",
};

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#16325c] text-white px-4 sm:px-6 py-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <Stethoscope className="w-5 h-5 text-sky-200" />
            </span>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold truncate">
                Terms of Service
              </h1>
              <p className="text-xs text-sky-200 truncate">
                NemrSurgeries — Orthopedics Pre-Op System
              </p>
            </div>
          </div>
          <Link
            href="/login"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition whitespace-nowrap shrink-0"
          >
            Back to App
          </Link>
        </div>

        <div className="p-6 sm:p-8 space-y-6 text-sm text-slate-700 leading-relaxed">
          <p className="text-xs text-slate-500">
            Effective Date: December 14, 2026
          </p>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              1. Authorized Use
            </h2>
            <p>
              NemrSurgeries is provided exclusively for authorized healthcare
              professionals and hospital staff provisioned by an administrator
              to manage preoperative orthopedic surgical preparation workflows.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              2. User Responsibilities
            </h2>
            <p>
              Users are responsible for keeping their login credentials
              confidential, ensuring clinical data accuracy, and complying with
              applicable hospital and local medical confidentiality policies
              when storing files in connected Google Drive accounts.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              3. Third-Party Storage (Google Drive)
            </h2>
            <p>
              Connecting Google Drive is optional. When connected, files and
              patient summary documents are stored in the user&apos;s own Google
              Drive account subject to Google&apos;s Terms of Service and
              storage quota.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">4. Contact</h2>
            <p>
              Questions regarding these terms may be sent to{" "}
              <a
                href="mailto:nemrsurgeries@gmail.com"
                className="text-[#16325c] font-semibold underline"
              >
                nemrsurgeries@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
