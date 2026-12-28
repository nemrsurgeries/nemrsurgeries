import type { Metadata } from "next";
import { ShieldCheck, ShieldX } from "lucide-react";
import { formatDocumentCode, parseDocumentCode } from "@/lib/document-code";
import { findIssuedDocument } from "@/lib/issued-documents";
import { VerifyCodeForm } from "../VerifyCodeForm";
import { VerifyShell } from "../VerifyShell";
import { FileCheck } from "./FileCheck";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify a document — NemrSurgeries",
  robots: { index: false },
};

export default async function VerifyDocumentPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const code = parseDocumentCode((await params).code);
  const doc = code ? await findIssuedDocument(code) : null;

  if (!doc) {
    return (
      <VerifyShell>
        <div className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
          <ShieldX className="w-6 h-6 shrink-0" />
          <div>
            <p className="font-bold">Not verified</p>
            <p className="text-sm mt-0.5">
              NemrSurgeries has no document with this code. Check the code, and
              don&apos;t rely on the document until the hospital confirms it.
            </p>
          </div>
        </div>
        <VerifyCodeForm />
      </VerifyShell>
    );
  }

  const rows = [
    ["Hospital", doc.hospitalName],
    ["Patient", doc.patientNameMasked],
    [
      "Issued",
      `${doc.issuedAt.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Africa/Cairo",
      })} (Cairo)`,
    ],
    ["Issued by", doc.issuedByName],
    ["Code", formatDocumentCode(doc.code)],
  ];

  return (
    <VerifyShell>
      <div className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
        <ShieldCheck className="w-6 h-6 shrink-0" />
        <div>
          <p className="font-bold">Issued by NemrSurgeries</p>
          <p className="text-sm mt-0.5">
            This code belongs to a real document. Check that these details match
            yours.
          </p>
        </div>
      </div>
      <dl className="divide-y divide-slate-100 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2">
            <dt className="text-slate-500 shrink-0">{label}</dt>
            <dd dir="auto" className="font-semibold text-slate-900 text-right break-words min-w-0">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <FileCheck sha256={doc.sha256} />
    </VerifyShell>
  );
}
