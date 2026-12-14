import Link from "next/link";
import { Stethoscope } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — NemrSurgeries",
  description:
    "Privacy policy and Google Drive data handling practices for NemrSurgeries.",
};

export default function PrivacyPolicyPage() {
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
                Privacy Policy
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
              1. Information We Collect
            </h2>
            <p>
              NemrSurgeries is an authorized clinical workflow application used
              by hospital surgical teams to organize preoperative patient
              preparation records, imaging files, and attachments. We collect
              account credentials provisioned by your administrator (username
              and full name) and clinical case data entered by authorized staff.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              2. Google Sign-In, Google Drive &amp; Limited Use
            </h2>
            <p>
              Authorized staff may sign in using their verified Google email
              (invite-only — matched strictly against existing staff accounts
              provisioned by the Super Admin) and may optionally connect their
              personal Google Drive account to store clinical attachments and
              patient summary documents inside a dedicated{" "}
              <code className="font-mono">NemrSurgeries</code> folder. We
              request only the <code className="font-mono">openid</code>,{" "}
              <code className="font-mono">userinfo.email</code>,{" "}
              <code className="font-mono">userinfo.profile</code>, and (when
              connecting Drive) <code className="font-mono">drive.file</code>{" "}
              OAuth scopes:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                NemrSurgeries can only access files and folders created directly
                by NemrSurgeries. It cannot read, modify, or delete any other
                files in your Google Drive.
              </li>
              <li>
                OAuth access and refresh tokens are encrypted at rest using
                AES-256-GCM and are used solely to upload, view, update, and
                delete files initiated by authorized hospital staff.
              </li>
              <li>
                You may disconnect your Google Drive account at any time from
                the application header, which revokes and deletes stored OAuth
                tokens.
              </li>
              <li>
                NemrSurgeries&apos;s use and transfer of information received
                from Google APIs adheres to the Google API Services User Data
                Policy, including the Limited Use requirements. We never sell
                Google user data or use it for advertising.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              3. Data Security &amp; Access Control
            </h2>
            <p>
              All traffic is encrypted over HTTPS. Access to patient records and
              uploaded attachments is restricted to authenticated users assigned
              to the corresponding hospital workspace.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">4. Contact</h2>
            <p>
              For privacy questions or data deletion requests, please contact{" "}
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
