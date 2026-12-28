"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Loader2, Printer, Share } from "lucide-react";
import { toast } from "sonner";

const REQUEST_TIMEOUT_MS = 75_000;

/** iPhone and iPad, including iPads that identify themselves as a Mac. */
function isIos(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function canShareFile(file: File): boolean {
  return Boolean(navigator.canShare?.({ files: [file] }));
}

async function fetchPdf(href: string, fileName: string): Promise<File> {
  let res: Response;
  let blob: Blob;
  try {
    res = await fetch(href, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    blob = await res.blob();
  } catch {
    throw new Error("Connection problem. Check your internet and try again.");
  }
  if (res.status === 401) {
    throw new Error("Your session has expired. Log in again, then download.");
  }
  if (res.status === 403 || res.status === 404) {
    throw new Error("This patient is no longer available to you.");
  }
  if (!res.ok || !blob.type.startsWith("application/pdf")) {
    throw new Error("The PDF could not be created. Please try again.");
  }
  return new File([blob], fileName, { type: "application/pdf" });
}

function saveWithBrowser(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some mobile browsers read the file only after asking the user to confirm.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Opens the browser's print dialog on the PDF itself. */
function printFile(file: File) {
  const url = URL.createObjectURL(file);
  const frame = document.createElement("iframe");
  frame.style.cssText =
    "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0";
  frame.onload = () => {
    try {
      frame.contentWindow!.focus();
      frame.contentWindow!.print();
    } catch {
      // This browser won't print an embedded PDF; the user can print the file.
      saveWithBrowser(file);
      toast.info("Open the downloaded PDF to print it.");
    }
  };
  frame.src = url;
  document.body.appendChild(frame);
  // The dialog reads from the frame, so keep it well past any normal use.
  setTimeout(() => {
    frame.remove();
    URL.revokeObjectURL(url);
  }, 10 * 60_000);
}

/**
 * Prints the same generated PDF that Download saves, so both always have the
 * same pages. Hidden on phones, where the share sheet / PDF app prints.
 */
export function PrintPdfButton({
  href,
  getFileName,
}: {
  href: string;
  getFileName: () => string;
}) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      const file = await fetchPdf(href, getFileName());
      if (isIos()) {
        saveWithBrowser(file);
        toast.info("Open the downloaded PDF to print it.");
      } else {
        printFile(file);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Printing failed.");
    } finally {
      setLoading(false);
    }
  }

  const Icon = loading ? Loader2 : Printer;
  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      aria-busy={loading}
      className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-70 text-[#16325c] text-xs font-semibold transition cursor-pointer whitespace-nowrap"
    >
      <Icon className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
      {loading ? "Preparing…" : "Print"}
    </button>
  );
}

/**
 * Fetches the PDF first, so a failure is a readable message rather than a
 * broken page, then saves it. iPhones and iPads get the system share sheet
 * ("Save to Files", WhatsApp, ...), which also works where downloads don't.
 */
export function DownloadPdfButton({
  href,
  getFileName,
}: {
  href: string;
  getFileName: () => string;
}) {
  const [loading, setLoading] = useState(false);
  const [readyFile, setReadyFile] = useState<File | null>(null);
  const currentHref = useRef(href);

  // A prepared file no longer matches once the options change.
  useEffect(() => {
    currentHref.current = href;
    setReadyFile(null);
  }, [href]);

  async function share(file: File) {
    try {
      await navigator.share({ files: [file] });
      setReadyFile(null);
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError") {
        // iOS only opens the sheet shortly after a tap; ask for another one.
        setReadyFile(file);
        toast.success("PDF ready", { description: "Tap “Save PDF” to keep it." });
      } else if (name !== "AbortError") {
        saveWithBrowser(file);
      }
    }
  }

  async function handleClick() {
    if (loading) return;
    if (readyFile) return share(readyFile);

    setLoading(true);
    try {
      const file = await fetchPdf(href, getFileName());
      if (currentHref.current !== href) return;
      if (isIos() && canShareFile(file)) {
        await share(file);
      } else {
        saveWithBrowser(file);
        toast.success("PDF downloaded");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setLoading(false);
    }
  }

  const Icon = loading ? Loader2 : readyFile ? Share : Download;
  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      aria-busy={loading}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16325c] hover:bg-[#1e4278] disabled:opacity-70 text-white text-xs font-semibold shadow-xs transition cursor-pointer whitespace-nowrap"
    >
      <Icon className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
      {loading ? "Preparing PDF…" : readyFile ? "Save PDF" : "Download PDF"}
    </button>
  );
}
