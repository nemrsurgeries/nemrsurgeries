"use client";

import { useEffect, useState } from "react";
import { Toaster } from "sonner";

export function ThemeToaster() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const sync = () => {
      setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
    };
    sync();
    window.addEventListener("nemr-theme-change", sync);
    return () => window.removeEventListener("nemr-theme-change", sync);
  }, []);

  return (
    <Toaster
      position="top-right"
      richColors
      closeButton
      theme={theme}
      toastOptions={{
        className: "font-sans",
      }}
    />
  );
}
