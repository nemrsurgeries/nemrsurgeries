import { NextResponse } from "next/server";
import { loadImagePreviews } from "@/lib/attachment-preview";
import { contentDisposition } from "@/lib/content-disposition";
import { generateDocumentCode } from "@/lib/document-code";
import { recordIssuedDocument } from "@/lib/issued-documents";
import { buildPaperFileName } from "@/lib/paper-labels";
import { loadPatientPaper } from "@/lib/patient-paper";
import { renderPatientPaperPdf } from "@/lib/pdf/PatientPaperDocument";

export const runtime = "nodejs";
export const maxDuration = 60;

const ERROR_STATUS = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
} as const;

/** Downloads the paper form as a real PDF. `?appendix=0` leaves out the images. */
export async function GET(
  request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  const { hospitalId, patientId } = await context.params;
  const paper = await loadPatientPaper(hospitalId, patientId);
  if (paper.error) {
    return NextResponse.json(
      { error: paper.error },
      { status: ERROR_STATUS[paper.error] }
    );
  }

  const includeAppendix =
    new URL(request.url).searchParams.get("appendix") !== "0";
  const title = buildPaperFileName(paper.patient.patientName);

  try {
    const previews = includeAppendix
      ? await loadImagePreviews(paper.rawAttachments)
      : new Map<string, Buffer>();

    const code = generateDocumentCode();
    const issuedAt = new Date();
    const pdf = await renderPatientPaperPdf({
      title,
      hospitalName: paper.hospital.name,
      hospitalLocation: paper.hospital.location,
      patient: paper.patient,
      attachments: paper.attachments,
      includeAppendix,
      previews,
      preparedBy: paper.user.fullName,
      code,
      issuedAt,
      verifyUrl: `${paper.origin}/verify`,
    });

    // Before sending: a PDF whose code can't be verified must never go out.
    await recordIssuedDocument({
      code,
      pdf,
      issuedAt,
      hospitalId: paper.hospital.id,
      hospitalName: paper.hospital.name,
      patientId: paper.patient.id!,
      patientName: paper.patient.patientName,
      issuedBy: paper.user.id,
      issuedByName: paper.user.fullName,
    });

    // Streamed, because serverless hosts cap the size of buffered responses.
    const chunkSize = 64 * 1024;
    let offset = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (offset >= pdf.length) return controller.close();
        controller.enqueue(
          new Uint8Array(pdf.subarray(offset, offset + chunkSize))
        );
        offset += chunkSize;
      },
    });

    return new Response(body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": contentDisposition("attachment", `${title}.pdf`),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("Failed to generate patient PDF:", err);
    return NextResponse.json(
      { error: "Could not generate the PDF. Please try again." },
      { status: 500 }
    );
  }
}
