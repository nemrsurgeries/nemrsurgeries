import type { AttachmentCategory } from "@/db/schema";

export const CATEGORY_LABELS: Record<AttachmentCategory, string> = {
  LAB: "Laboratory Results",
  PRE_XRAY: "Pre-Reduction X-Ray",
  POST_XRAY: "Post-Reduction X-Ray",
  FOLLOWUP_XRAY: "New / Follow-up X-Ray",
  CT_VIDEO: "CT Scan / Videos",
  ECG: "ECG",
  ECHO: "Echocardiography",
  FUNDING: "Funding Documents",
};

/** Appendix order: same order as the sections of the form. */
const CATEGORY_ORDER = Object.keys(CATEGORY_LABELS) as AttachmentCategory[];

interface LabelledAttachment {
  category: AttachmentCategory;
  mimeType: string;
  fileName: string;
}

export function formatAttachmentChipLabel(
  att: LabelledAttachment,
  index: number
): string {
  const num = index + 1;
  const isVideo = att.mimeType.startsWith("video/");
  const isPdf = att.mimeType === "application/pdf";

  switch (att.category) {
    case "LAB":
      return isPdf ? `Lab PDF ${num}` : `Lab ${num}`;
    case "PRE_XRAY":
    case "POST_XRAY":
    case "FOLLOWUP_XRAY":
      return isVideo ? `X-Ray Video ${num}` : `X-Ray ${num}`;
    case "CT_VIDEO":
      return isVideo
        ? `CT Video ${num}`
        : isPdf
        ? `CT Report ${num}`
        : `CT Image ${num}`;
    case "ECG":
      return isPdf ? `ECG PDF ${num}` : `ECG ${num}`;
    case "ECHO":
      return isPdf ? `Echo PDF ${num}` : `Echo ${num}`;
    case "FUNDING":
      return isPdf ? `Funding PDF ${num}` : `Funding ${num}`;
    default:
      return `File ${num}`;
  }
}

/** Phones upload photos with a random UUID as the name; that tells a reader nothing. */
function readableFileName(fileName: string): string | null {
  const base = fileName.replace(/\.[^.]+$/, "").trim();
  const isRandom = /^[0-9a-f]{8}-?([0-9a-f]{4}-?){3}[0-9a-f]{12}/i.test(base);
  return !base || isRandom ? null : fileName;
}

/**
 * Attachments in form order, each with its section name, the same numbered
 * label as its link in section 4, and its file name when that is meaningful.
 */
export function buildAppendixItems<T extends LabelledAttachment>(
  attachments: T[]
): { att: T; section: string; label: string; fileName: string | null }[] {
  return CATEGORY_ORDER.flatMap((category) =>
    attachments
      .filter((a) => a.category === category)
      .map((att, i) => ({
        att,
        section: CATEGORY_LABELS[category],
        label: formatAttachmentChipLabel(att, i),
        fileName: readableFileName(att.fileName),
      }))
  );
}

/** e.g. "Sara Ali - 2026-12-28 - NemrSurgeries" (no extension). */
export function buildPaperFileName(
  patientName: string,
  date = new Date()
): string {
  const name =
    patientName
      .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "Patient";
  // en-CA formats as YYYY-MM-DD; the hospitals are in Egypt, the server is not.
  const day = date.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
  return `${name} - ${day} - NemrSurgeries`;
}
