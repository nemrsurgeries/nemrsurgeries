import { NextResponse } from "next/server";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { resolveHospital } from "@/lib/slugs";
import { listHospitalTeam } from "@/lib/team-query";

export async function GET(
  _request: Request,
  context: { params: Promise<{ hospitalId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { hospitalId: hospitalParam } = await context.params;
    const hospital = await resolveHospital(hospitalParam);
    if (!hospital) {
      return NextResponse.json({ error: "Hospital not found" }, { status: 404 });
    }

    const access = await verifyHospitalAccess(user, hospital.id);
    if (!access.allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const team = await listHospitalTeam(hospital.id);
    return NextResponse.json({ team });
  } catch (err) {
    console.error("GET /api/hospitals/[hospitalId]/team error:", err);
    return NextResponse.json(
      { error: "Failed to load hospital team" },
      { status: 500 }
    );
  }
}
