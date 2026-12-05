import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getStoragePoolUsage } from "@/lib/storage";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const usage = await getStoragePoolUsage();
  return NextResponse.json(usage);
}
