import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  buildLogbookCsv,
  filterLogbookCases,
  listUserLogbookCases,
} from "@/lib/logbook-query";
import { formatDoctorCaseRole, FUNDING_LABELS } from "@/lib/constants";
import { computeReadiness } from "@/lib/readiness";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const format = url.searchParams.get("format");
    const filters = {
      q: url.searchParams.get("q"),
      hospitalId: url.searchParams.get("hospitalId"),
      role: url.searchParams.get("role"),
      fromDate: url.searchParams.get("fromDate"),
      toDate: url.searchParams.get("toDate"),
    };

    const allCases = await listUserLogbookCases(user.id);
    const filtered = filterLogbookCases(allCases, filters);

    if (format === "csv") {
      const csv = buildLogbookCsv(
        filtered.map((item) => {
          const readiness = computeReadiness(item);
          return {
            hospitalName: item.hospitalName,
            patientName: item.patientName,
            age: item.age,
            mrnId: item.mrnId,
            dateOfAdmission: item.dateOfAdmission,
            dateOfFracture: item.dateOfFracture,
            fractureDescription: item.fractureDescription,
            roleLabel:
              formatDoctorCaseRole(item.doctorRole, item.doctorRoleOther) ?? "",
            readinessLabel: readiness.ready ? "Ready for OR" : "Pending",
            anestheticClearance:
              item.anestheticClearance === "APPROVED"
                ? "Approved"
                : item.anestheticClearance === "PENDING_NOT_FIT"
                ? "Pending / Not Fit"
                : "",
            fundingLabel: item.fundingStatus
              ? FUNDING_LABELS[item.fundingStatus]
              : "",
            updatedAt: item.updatedAt,
          };
        })
      );

      const today = new Date().toISOString().slice(0, 10);
      const safeUser = user.username.replace(/[^a-z0-9_-]/gi, "_");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="nemrsurgeries-logbook-${safeUser}-${today}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json({ cases: filtered });
  } catch (err) {
    console.error("GET /api/my-cases error:", err);
    return NextResponse.json(
      { error: "Failed to load surgical logbook" },
      { status: 500 }
    );
  }
}
