import sharp from "sharp";
import type { patientAttachments } from "@/db/schema";
import { fetchGoogleDriveFileStream } from "@/lib/google-drive";
import { createPresignedDownloadUrl, readLocalObject } from "@/lib/storage";

type AttachmentRow = typeof patientAttachments.$inferSelect;

const FETCH_TIMEOUT_MS = 15_000;
/** Leaves time to build the PDF within the route's 60-second limit. */
const TOTAL_BUDGET_MS = 40_000;
const CONCURRENCY = 5;

async function readAttachmentBytes(att: AttachmentRow): Promise<Buffer> {
  if (att.storageProvider === "local") return readLocalObject(att.fileKey);

  let res: Response;
  if (att.storageProvider === "google_drive") {
    if (!att.uploadedBy || att.fileKey.startsWith("pending:")) {
      throw new Error("Google Drive file is not ready");
    }
    res = await fetchGoogleDriveFileStream(att.uploadedBy, att.fileKey);
  } else {
    const url = await createPresignedDownloadUrl(
      att.fileKey,
      att.storageProvider,
      att.mimeType
    );
    res = await fetch(url);
  }
  if (!res.ok) throw new Error(`Storage responded ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Upright JPEG, small enough to embed many in one PDF; the link opens the original. */
async function createPreview(att: AttachmentRow): Promise<Buffer> {
  const bytes = await readAttachmentBytes(att);
  return sharp(bytes)
    .rotate()
    .resize(1100, 1100, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 80 })
    .toBuffer();
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("Timed out loading attachment")),
      ms
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Previews of the image attachments, by attachment id. An image that can't be
 * loaded is left out, so one bad file never blocks the whole document.
 */
export async function loadImagePreviews(
  attachments: AttachmentRow[]
): Promise<Map<string, Buffer>> {
  const previews = new Map<string, Buffer>();
  const queue = attachments.filter((a) => a.mimeType.startsWith("image/"));

  const deadline = Date.now() + TOTAL_BUDGET_MS;

  async function worker() {
    for (let att = queue.shift(); att; att = queue.shift()) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) return;
      try {
        previews.set(
          att.id,
          await withTimeout(
            createPreview(att),
            Math.min(FETCH_TIMEOUT_MS, remaining)
          )
        );
      } catch (err) {
        console.error(`PDF preview failed for attachment ${att.id}:`, err);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return previews;
}
