"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "nemr-theme";

export function ThemeToggle({
  variant = "header",
}: {
  variant?: "header" | "floating";
}) {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
    setMounted(true);
  }, []);

  function toggleTheme() {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem(STORAGE_KEY, nextDark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(
      new CustomEvent("nemr-theme-change", {
        detail: { theme: nextDark ? "dark" : "light" },
      })
    );
  }

  const baseClass =
    variant === "floating"
      ? "inline-flex items-center justify-center p-2.5 rounded-xl bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-amber-300 shadow-sm hover:scale-105 transition cursor-pointer"
      : "inline-flex items-center justify-center p-2 rounded-lg bg-white/10 hover:bg-white/20 text-sky-100 transition cursor-pointer";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={baseClass}
      title={mounted ? (isDark ? "Switch to Light Mode" : "Switch to Dark Mode") : "Toggle theme"}
      aria-label={mounted ? (isDark ? "Switch to Light Mode" : "Switch to Dark Mode") : "Toggle theme"}
    >
      {mounted && isDark ? (
        <Sun className="w-4 h-4 text-amber-300" />
      ) : (
        <Moon className="w-4 h-4" />
      )}
    </button>
  );
}
