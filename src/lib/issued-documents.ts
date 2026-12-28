import crypto from "crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { issuedDocuments } from "@/db/schema";

/**
 * "Shahd Mahmoud" -> "S••• M•••". The verify page is public, so it shows just
 * enough to compare with the document in hand.
 */
export function maskPatientName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${Array.from(part)[0]}•••`)
    .join(" ");
}

/** Records a generated PDF so its code and exact contents can be verified. */
export async function recordIssuedDocument(params: {
  code: string;
  pdf: Buffer;
  issuedAt: Date;
  hospitalId: string;
  hospitalName: string;
  patientId: string;
  patientName: string;
  issuedBy: string;
  issuedByName: string;
}): Promise<void> {
  await getDb()
    .insert(issuedDocuments)
    .values({
      code: params.code,
      sha256: crypto.createHash("sha256").update(params.pdf).digest("hex"),
      hospitalId: params.hospitalId,
      hospitalName: params.hospitalName,
      patientId: params.patientId,
      patientNameMasked: maskPatientName(params.patientName),
      issuedBy: params.issuedBy,
      issuedByName: params.issuedByName,
      issuedAt: params.issuedAt,
    });
}

export async function findIssuedDocument(code: string) {
  const [doc] = await getDb()
    .select({
      code: issuedDocuments.code,
      sha256: issuedDocuments.sha256,
      hospitalName: issuedDocuments.hospitalName,
      patientNameMasked: issuedDocuments.patientNameMasked,
      issuedByName: issuedDocuments.issuedByName,
      issuedAt: issuedDocuments.issuedAt,
    })
    .from(issuedDocuments)
    .where(eq(issuedDocuments.code, code))
    .limit(1);
  return doc ?? null;
}
