export function parseDeviceLabel(userAgent?: string | null): {
  label: string;
  deviceType: "mobile" | "tablet" | "desktop";
} {
  if (!userAgent) {
    return { label: "Unknown device", deviceType: "desktop" };
  }
  const ua = userAgent.toLowerCase();

  let browser = "Browser";
  if (ua.includes("edg/")) browser = "Edge";
  else if (ua.includes("opr/") || ua.includes("opera")) browser = "Opera";
  else if (ua.includes("chrome/") && !ua.includes("edg/")) browser = "Chrome";
  else if (ua.includes("firefox/")) browser = "Firefox";
  else if (ua.includes("safari/") && !ua.includes("chrome/")) browser = "Safari";

  let os = "Unknown OS";
  let deviceType: "mobile" | "tablet" | "desktop" = "desktop";

  if (ua.includes("iphone")) {
    os = "iPhone";
    deviceType = "mobile";
  } else if (ua.includes("ipad")) {
    os = "iPad";
    deviceType = "tablet";
  } else if (ua.includes("android")) {
    os = "Android";
    deviceType = ua.includes("mobile") ? "mobile" : "tablet";
  } else if (ua.includes("windows")) {
    os = "Windows";
  } else if (ua.includes("mac os") || ua.includes("macintosh")) {
    os = "macOS";
  } else if (ua.includes("linux")) {
    os = "Linux";
  }

  return { label: `${browser} on ${os}`, deviceType };
}
