"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, HardDrive, Loader2, Unplug } from "lucide-react";
import { toast } from "sonner";

interface DriveStatus {
  configured: boolean;
  connected: boolean;
  googleEmail: string | null;
}

export function GoogleDriveConnectButton() {
  const pathname = usePathname();
  const [status, setStatus] = useState<DriveStatus | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/integrations/google-drive/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setStatus(data);
      })
      .catch(() => {
        // Ignore transient errors
      });
    return () => {
      active = false;
    };
  }, []);

  // Show OAuth return toast and clean the query param
  useEffect(() => {
    const url = new URL(window.location.href);
    const gdrive = url.searchParams.get("gdrive");
    if (!gdrive) return;

    if (gdrive === "connected") {
      toast.success("Google Drive connected! Your uploads & patient summaries will now save to Drive.");
    } else if (gdrive === "cancelled") {
      toast.info("Google Drive connection was cancelled.");
    } else if (gdrive === "not_configured") {
      toast.error("Google Drive OAuth is not configured on the server yet.");
    } else {
      toast.error("Could not connect Google Drive. Please try again.");
    }

    url.searchParams.delete("gdrive");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  function handleConnect() {
    if (status && !status.configured) {
      toast.error(
        "Google Drive is not configured yet. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_DRIVE_TOKEN_ENCRYPTION_KEY in environment variables."
      );
      return;
    }
    const returnTo = encodeURIComponent(pathname || "/hospitals");
    window.location.href = `/api/integrations/google-drive/connect?returnTo=${returnTo}`;
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      const res = await fetch("/api/integrations/google-drive/disconnect", {
        method: "DELETE",
      });
      if (res.ok) {
        setStatus((prev) =>
          prev ? { ...prev, connected: false, googleEmail: null } : prev
        );
        setMenuOpen(false);
        toast.success("Google Drive disconnected.");
      } else {
        toast.error("Failed to disconnect Google Drive.");
      }
    } finally {
      setDisconnecting(false);
    }
  }

  if (!status) {
    return null;
  }

  if (!status.connected) {
    return (
      <button
        type="button"
        onClick={handleConnect}
        title="Connect your personal Google Drive for direct file & patient summary storage"
        aria-label="Connect Google Drive"
        className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm p-2 sm:px-3 sm:py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-sky-100 transition font-medium cursor-pointer"
      >
        <HardDrive className="w-4 h-4 text-sky-200 shrink-0" />
        <span className="hidden sm:inline">Connect Drive</span>
      </button>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        title={`Google Drive connected (${status.googleEmail})`}
        aria-label={`Google Drive connected (${status.googleEmail})`}
        className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm p-2 sm:px-3 sm:py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-100 transition font-medium cursor-pointer"
      >
        <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
        <span className="hidden sm:inline">Drive</span>
      </button>

      {menuOpen && (
        <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-72 rounded-xl bg-white text-slate-800 shadow-lg border border-slate-200 p-3.5 z-50 space-y-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Google Drive Connected
            </div>
            <div className="text-xs text-slate-600 break-all font-medium">
              {status.googleEmail}
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Your clinical uploads and patient summaries save directly to your{" "}
              <span className="font-mono text-slate-700">NemrSurgeries</span>{" "}
              folder in Google Drive.
            </p>
          </div>

          <button
            type="button"
            disabled={disconnecting}
            onClick={handleDisconnect}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition cursor-pointer disabled:opacity-60"
          >
            {disconnecting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Unplug className="w-3.5 h-3.5" />
            )}
            Disconnect Google Drive
          </button>
        </div>
      )}
    </div>
  );
}
