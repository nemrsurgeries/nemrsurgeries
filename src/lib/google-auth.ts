export const GOOGLE_LOGIN_STATE_COOKIE = "nemr_google_login_state";

export function getGoogleLoginRedirectUri(requestOrigin: string): string {
  const cleanOrigin = requestOrigin.replace(/\/+$/, "");
  // Always use localhost origin during local development so state cookies match
  if (
    cleanOrigin.startsWith("http://localhost") ||
    cleanOrigin.startsWith("http://127.0.0.1")
  ) {
    return `${cleanOrigin}/api/auth/google/callback`;
  }
  const override = process.env.GOOGLE_LOGIN_REDIRECT_URI?.trim();
  if (override) return override;
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") ||
    process.env.APP_URL?.trim().replace(/\/+$/, "");
  const base = configured || cleanOrigin;
  return `${base}/api/auth/google/callback`;
}
