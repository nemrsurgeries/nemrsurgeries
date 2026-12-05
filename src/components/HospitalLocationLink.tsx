import { ExternalLink, MapPin } from "lucide-react";

const URL_REGEX = /^https?:\/\/\S+$/i;

export function isLocationUrl(location: string | null | undefined): boolean {
  return Boolean(location && URL_REGEX.test(location.trim()));
}

export function HospitalLocationLink({
  location,
  className = "",
}: {
  location: string | null | undefined;
  className?: string;
}) {
  if (!location?.trim()) return null;
  const trimmed = location.trim();

  if (isLocationUrl(trimmed)) {
    return (
      <a
        href={trimmed}
        target="_blank"
        rel="noreferrer"
        className={`inline-flex items-center gap-1 text-xs font-semibold text-[#16325c] hover:underline ${className}`}
        title="Open hospital location in Maps"
      >
        <MapPin className="w-3.5 h-3.5 shrink-0" />
        <span>Open in Maps</span>
        <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
      </a>
    );
  }

  return (
    <p
      className={`inline-flex items-center gap-1 text-xs text-slate-500 max-w-full truncate ${className}`}
      title={trimmed}
    >
      <MapPin className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{trimmed}</span>
    </p>
  );
}
