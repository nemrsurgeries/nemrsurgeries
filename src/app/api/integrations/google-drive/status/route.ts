import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getUserGoogleDriveAccount,
  isGoogleDriveConfigured,
} from "@/lib/google-drive";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const configured = isGoogleDriveConfigured();
  if (!configured) {
    return NextResponse.json({
      configured: false,
      connected: false,
      googleEmail: null,
    });
  }

  try {
    const account = await getUserGoogleDriveAccount(user.id);
    return NextResponse.json({
      configured: true,
      connected: Boolean(account),
      googleEmail: account?.googleEmail ?? null,
      connectedAt: account?.createdAt ?? null,
    });
  } catch (err) {
    console.error("Failed to fetch Google Drive status:", err);
    return NextResponse.json({
      configured: true,
      connected: false,
      googleEmail: null,
      transientError: true,
    });
  }
}
