"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Stethoscope, User } from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/ThemeToggle";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  not_registered:
    "No staff account is linked to this Google email. Please ask the Super Admin to add your email to your account.",
  disabled: "This account has been deactivated by the administrator.",
  cancelled: "Google sign-in was cancelled.",
  unverified: "Your Google account email must be verified to sign in.",
  not_configured: "Google Sign-In is not configured on the server yet.",
  invalid_state: "Your sign-in session expired. Please try again.",
  error: "Could not complete Google sign-in. Please try again.",
};

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    const oauth = url.searchParams.get("oauth");
    if (!oauth) return;
    toast.error(OAUTH_ERROR_MESSAGES[oauth] || OAUTH_ERROR_MESSAGES.error);
    url.searchParams.delete("oauth");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Sign in failed.");
        return;
      }

      if (data.user?.isSuperAdmin) {
        router.push("/admin");
      } else if (data.hospitals?.length === 1) {
        const h = data.hospitals[0];
        router.push(`/hospitals/${h.hospitalSlug || h.hospitalId}`);
      } else {
        router.push("/hospitals");
      }
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-100 via-sky-50 to-slate-200 px-4 py-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="relative bg-[#16325c] px-6 py-7 text-white text-center">
          <div className="absolute top-3 right-3">
            <ThemeToggle />
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center mx-auto mb-3">
            <Stethoscope className="w-7 h-7 text-sky-200" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">
            NemrSurgeries — Orthopedics
          </h1>
          <p className="text-xs text-sky-200 mt-1">
            Preoperative Patient Preparation & Clinical Workflow System
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          <button
            type="button"
            disabled={loading || googleLoading}
            onClick={() => {
              setGoogleLoading(true);
              window.location.href = "/api/auth/google";
            }}
            className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-semibold text-sm transition flex items-center justify-center gap-2.5 shadow-2xs disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
          </button>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-slate-200" />
            <span className="shrink mx-3 text-[11px] uppercase tracking-wider font-semibold text-slate-400">
              or sign in with username
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Username or Admin Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. nemrsurgeries or dr.ahmed"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c] focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16325c] focus:border-transparent"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full py-2.5 px-4 rounded-lg bg-[#16325c] hover:bg-[#1e4278] text-white font-semibold text-sm transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>

          <div className="text-center space-y-1.5 pt-1">
            <p className="text-xs text-slate-500">
              Access is restricted to authorized hospital staff provisioned by the
              Super Admin.
            </p>
            <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
              <Link href="/privacy" className="hover:text-slate-600 hover:underline">
                Privacy Policy
              </Link>
              <span>·</span>
              <Link href="/terms" className="hover:text-slate-600 hover:underline">
                Terms of Service
              </Link>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
