"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { HardDrive, X } from "lucide-react";

const DISMISS_KEY = "nemr_gdrive_banner_dismissed";

export function GoogleDriveConnectBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // ignore storage errors
    }

    let active = true;
    fetch("/api/integrations/google-drive/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && data.configured && !data.connected) {
          setVisible(true);
        }
      })
      .catch(() => {
        // ignore transient errors
      });

    return () => {
      active = false;
    };
  }, []);

  if (!visible) return null;

  function handleDismiss() {
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  function handleConnect() {
    const returnTo = encodeURIComponent(pathname || "/hospitals");
    window.location.href = `/api/integrations/google-drive/connect?returnTo=${returnTo}`;
  }

  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <span className="w-9 h-9 rounded-xl bg-[#16325c] text-sky-200 flex items-center justify-center shrink-0">
          <HardDrive className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-bold text-slate-900">
            Save X-rays, videos &amp; patient summaries directly to your Google Drive
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            Connect your Google account once — every upload and patient summary
            will organize automatically inside your{" "}
            <span className="font-mono">NemrSurgeries</span> folder.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <button
          type="button"
          onClick={handleConnect}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#16325c] hover:bg-[#1e4278] text-white text-xs font-semibold transition cursor-pointer whitespace-nowrap"
        >
          <HardDrive className="w-3.5 h-3.5" />
          Connect Drive
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white/60 transition cursor-pointer"
          title="Dismiss"
          aria-label="Dismiss Google Drive prompt"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
