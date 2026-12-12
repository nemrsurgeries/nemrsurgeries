import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  buildGoogleAuthUrl,
  isGoogleDriveConfigured,
} from "@/lib/google-drive";

const STATE_COOKIE = "nemr_gdrive_oauth_state";
const RETURN_TO_COOKIE = "nemr_gdrive_return_to";

function sanitizeReturnTo(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/hospitals";
  }
  return raw;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const url = new URL(request.url);
  if (!user) {
    return NextResponse.redirect(new URL("/login", url.origin));
  }

  const returnTo = sanitizeReturnTo(url.searchParams.get("returnTo"));
  if (!isGoogleDriveConfigured()) {
    const target = new URL(returnTo, url.origin);
    target.searchParams.set("gdrive", "not_configured");
    return NextResponse.redirect(target);
  }

  const state = crypto.randomBytes(24).toString("hex");
  const cookieStore = await cookies();
  const cookieOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600, // 10 minutes
  };

  cookieStore.set(STATE_COOKIE, state, cookieOpts);
  cookieStore.set(RETURN_TO_COOKIE, returnTo, cookieOpts);

  const authUrl = buildGoogleAuthUrl({
    state,
    requestOrigin: url.origin,
  });

  return NextResponse.redirect(authUrl);
}
