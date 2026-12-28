import type { Metadata } from "next";
import { VerifyCodeForm } from "./VerifyCodeForm";
import { VerifyShell } from "./VerifyShell";

export const metadata: Metadata = {
  title: "Verify a document — NemrSurgeries",
  robots: { index: false },
};

export default function VerifyPage() {
  return (
    <VerifyShell>
      <p className="text-sm text-slate-700">
        Check that a patient form was issued by NemrSurgeries. Scan its QR code, or
        type the code here.
      </p>
      <VerifyCodeForm />
    </VerifyShell>
  );
}
