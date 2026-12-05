import crypto from "crypto";

function getSigningSecret(): string {
  return (
    process.env.PDF_LINK_SECRET ||
    process.env.DATABASE_URL ||
    "nemrsurgeries-orthopedics-pdf-link-secret"
  );
}

/**
 * Generates an HMAC signature for a permanent clickable PDF attachment link.
 * Allows authorized recipients of an exported PDF to open the attachment
 * without raw S3/B2 presigned URLs expiring after 1 hour.
 */
export function signAttachmentAccessToken(params: {
  hospitalId: string;
  patientId: string;
  attachmentId: string;
}): string {
  const payload = `${params.hospitalId}:${params.patientId}:${params.attachmentId}`;
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url")
    .slice(0, 32);
}

export function verifyAttachmentAccessToken(
  params: {
    hospitalId: string;
    patientId: string;
    attachmentId: string;
  },
  token: string | null | undefined
): boolean {
  if (!token) return false;
  const expected = signAttachmentAccessToken(params);
  if (token.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export function buildPermanentAttachmentPath(params: {
  hospitalId: string;
  patientId: string;
  attachmentId: string;
}): string {
  const sig = signAttachmentAccessToken(params);
  return `/api/hospitals/${params.hospitalId}/patients/${params.patientId}/attachments/${params.attachmentId}/open?sig=${encodeURIComponent(sig)}`;
}

/**
 * In-app link to an attachment for logged-in hospital users. It goes through
 * the /open route, which checks the session and redirects to a freshly
 * presigned storage URL on every request, so it never expires while a
 * patient page is left open.
 */
export function buildAttachmentOpenPath(params: {
  hospitalId: string;
  patientId: string;
  attachmentId: string;
}): string {
  return `/api/hospitals/${params.hospitalId}/patients/${params.patientId}/attachments/${params.attachmentId}/open`;
}
