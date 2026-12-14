import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { userGoogleDriveAccounts, users } from "@/db/schema";
import { createSession, getUserHospitals } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  getGoogleLoginRedirectUri,
  GOOGLE_LOGIN_STATE_COOKIE,
} from "@/lib/google-auth";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const cookieStore = await cookies();
  const storedState = cookieStore.get(GOOGLE_LOGIN_STATE_COOKIE)?.value;
  cookieStore.delete(GOOGLE_LOGIN_STATE_COOKIE);

  const redirectLoginError = (code: string) => {
    const target = new URL("/login", url.origin);
    target.searchParams.set("oauth", code);
    return NextResponse.redirect(target);
  };

  if (url.searchParams.get("error")) {
    return redirectLoginError("cancelled");
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || !storedState || state !== storedState) {
    return redirectLoginError("invalid_state");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return redirectLoginError("not_configured");
  }

  try {
    const redirectUri = getGoogleLoginRedirectUri(url.origin);
    const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      console.error("Google login token exchange failed:", await tokenRes.text());
      return redirectLoginError("error");
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return redirectLoginError("error");
    }

    const infoRes = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!infoRes.ok) {
      return redirectLoginError("error");
    }

    const info = (await infoRes.json()) as {
      email?: string;
      email_verified?: boolean;
    };

    const email = info.email?.trim().toLowerCase();
    if (!email || !info.email_verified) {
      return redirectLoginError("unverified");
    }

    const db = getDb();
    const superAdminEmail = (
      process.env.SUPER_ADMIN_EMAIL || "nemrsurgeries@gmail.com"
    )
      .trim()
      .toLowerCase();

    // 1. Match by users.email, users.username, or Super Admin email
    let [matchedUser] = await db
      .select()
      .from(users)
      .where(
        email === superAdminEmail || email === "nemrsurgeries@gmail.com"
          ? eq(users.username, "nemrsurgeries")
          : sql`lower(${users.email}) = ${email} OR lower(${users.username}) = ${email}`
      )
      .limit(1);

    // 2. Fallback: match by a connected Google Drive account email
    if (!matchedUser) {
      const [driveMatch] = await db
        .select({ user: users })
        .from(userGoogleDriveAccounts)
        .innerJoin(users, eq(userGoogleDriveAccounts.userId, users.id))
        .where(sql`lower(${userGoogleDriveAccounts.googleEmail}) = ${email}`)
        .limit(1);
      matchedUser = driveMatch?.user;
    }

    if (!matchedUser) {
      return redirectLoginError("not_registered");
    }

    if (!matchedUser.isActive) {
      return redirectLoginError("disabled");
    }

    // Save verified email to profile if not yet populated
    if (!matchedUser.email) {
      await db
        .update(users)
        .set({ email, updatedAt: new Date() })
        .where(eq(users.id, matchedUser.id));
    }

    await createSession(matchedUser.id);

    await writeAuditLog({
      actorUserId: matchedUser.id,
      entityType: "USER",
      entityId: matchedUser.id,
      action: "LOGIN_GOOGLE",
      details: { email },
    });

    if (matchedUser.isSuperAdmin) {
      return NextResponse.redirect(new URL("/admin", url.origin));
    }

    const userHospitals = await getUserHospitals({
      id: matchedUser.id,
      username: matchedUser.username,
      fullName: matchedUser.fullName,
      isSuperAdmin: matchedUser.isSuperAdmin,
      isActive: matchedUser.isActive,
    });

    if (userHospitals.length === 1) {
      const h = userHospitals[0];
      return NextResponse.redirect(
        new URL(`/hospitals/${h.hospitalSlug || h.hospitalId}`, url.origin)
      );
    }

    return NextResponse.redirect(new URL("/hospitals", url.origin));
  } catch (err) {
    console.error("Google Sign-In callback failed:", err);
    return redirectLoginError("error");
  }
}
