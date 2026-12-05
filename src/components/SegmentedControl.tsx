"use client";

export type SegmentTone = "neutral" | "good" | "bad";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  /** Colour used when this option is selected. Defaults to "neutral". */
  tone?: SegmentTone;
}

const SELECTED_CLASSES: Record<SegmentTone, string> = {
  neutral: "bg-[#16325c] text-white border-transparent",
  good: "bg-emerald-50 text-emerald-700 border-emerald-200",
  bad: "bg-red-50 text-red-700 border-red-200",
};

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  size = "sm",
  className = "",
}: {
  value: T | "";
  onChange: (value: T) => void;
  options: SegmentOption<T>[];
  ariaLabel: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const pad = size === "md" ? "px-3.5 py-1.5 text-sm" : "px-2.5 py-1 text-xs";
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5 ${className}`}
    >
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={`flex-1 whitespace-nowrap rounded-md border font-semibold transition cursor-pointer ${pad} ${
              selected
                ? SELECTED_CLASSES[opt.tone ?? "neutral"]
                : "border-transparent text-slate-600 hover:bg-slate-100"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
