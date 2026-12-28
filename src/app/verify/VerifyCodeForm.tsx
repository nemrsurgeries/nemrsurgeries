"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { parseDocumentCode } from "@/lib/document-code";

export function VerifyCodeForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const code = parseDocumentCode(value);
    if (!code) return setError(true);
    router.push(`/verify/${code}`);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <label htmlFor="code" className="block text-sm font-semibold text-slate-900">
        Code at the bottom of the page
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id="code"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(false);
          }}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={error}
          aria-describedby={error ? "code-error" : undefined}
          className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-mono text-slate-900"
        />
        <button
          type="submit"
          className="px-4 py-2.5 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-sm font-semibold transition cursor-pointer"
        >
          Verify
        </button>
      </div>
      {error && (
        <p id="code-error" role="alert" className="text-sm text-red-700">
          The code has 16 letters and numbers. Please check it and try again.
        </p>
      )}
    </form>
  );
}
