import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { userGoogleDriveAccounts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  encryptToken,
  ensureDriveFolder,
  exchangeCodeForTokens,
  fetchGoogleUserEmail,
} from "@/lib/google-drive";

const STATE_COOKIE = "nemr_gdrive_oauth_state";
const RETURN_TO_COOKIE = "nemr_gdrive_return_to";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const cookieStore = await cookies();

  const storedState = cookieStore.get(STATE_COOKIE)?.value;
  const returnTo = cookieStore.get(RETURN_TO_COOKIE)?.value || "/hospitals";
  cookieStore.delete(STATE_COOKIE);
  cookieStore.delete(RETURN_TO_COOKIE);

  const safeReturnTo =
    returnTo.startsWith("/") && !returnTo.startsWith("//")
      ? returnTo
      : "/hospitals";

  const redirectWithStatus = (status: string) => {
    const target = new URL(safeReturnTo, url.origin);
    target.searchParams.set("gdrive", status);
    return NextResponse.redirect(target);
  };

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", url.origin));
  }

  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    return redirectWithStatus("cancelled");
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || !storedState || state !== storedState) {
    return redirectWithStatus("invalid_state");
  }

  try {
    const tokens = await exchangeCodeForTokens({
      code,
      requestOrigin: url.origin,
    });
    const googleEmail = await fetchGoogleUserEmail(tokens.accessToken);
    const rootFolderId = await ensureDriveFolder(
      tokens.accessToken,
      "NemrSurgeries"
    );

    const db = getDb();
    await db
      .insert(userGoogleDriveAccounts)
      .values({
        userId: user.id,
        googleEmail,
        encryptedAccessToken: encryptToken(tokens.accessToken),
        encryptedRefreshToken: encryptToken(tokens.refreshToken),
        tokenExpiresAt: tokens.expiresAt,
        rootFolderId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userGoogleDriveAccounts.userId,
        set: {
          googleEmail,
          encryptedAccessToken: encryptToken(tokens.accessToken),
          encryptedRefreshToken: encryptToken(tokens.refreshToken),
          tokenExpiresAt: tokens.expiresAt,
          rootFolderId,
          updatedAt: new Date(),
        },
      });

    await writeAuditLog({
      actorUserId: user.id,
      entityType: "INTEGRATION",
      entityId: user.id,
      action: "CONNECT_GOOGLE_DRIVE",
      details: { googleEmail },
    });

    return redirectWithStatus("connected");
  } catch (err) {
    console.error("Google Drive OAuth callback failed:", err);
    return redirectWithStatus("error");
  }
}
