"use client";

import { getAvatarColorHex, getUserInitials } from "@/lib/constants";

export function UserAvatar({
  fullName,
  username,
  avatarUrl,
  avatarColor,
  className = "w-8 h-8 rounded-lg text-xs",
}: {
  fullName?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
  avatarColor?: string | null;
  className?: string;
}) {
  const initials = getUserInitials(fullName, username);
  const bgHex = getAvatarColorHex(avatarColor);

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={fullName || username || "Profile photo"}
        className={`${className} object-cover shrink-0 select-none bg-slate-200`}
      />
    );
  }

  return (
    <span
      style={{ backgroundColor: bgHex }}
      className={`${className} text-white font-bold inline-flex items-center justify-center shrink-0 select-none`}
    >
      {initials}
    </span>
  );
}
