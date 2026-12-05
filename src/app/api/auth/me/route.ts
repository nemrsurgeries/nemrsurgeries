import { NextResponse } from "next/server";
import { getCurrentUser, getUserHospitals } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ user: null, hospitals: [] }, { status: 401 });
    }
    const hospitals = await getUserHospitals(user);
    return NextResponse.json({ user, hospitals });
  } catch (err) {
    console.error("GET /api/auth/me error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
