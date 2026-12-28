import { formatLabResult, LAB_TESTS } from "@/lib/labs";
import crypto from "crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  patients,
  userGoogleDriveAccounts,
  type AttachmentCategory,
} from "@/db/schema";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";
const GOOGLE_DRIVE_API = "https://www.googleapis.com/drive/v3";
const GOOGLE_DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";

const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

const ROOT_FOLDER_NAME = "NemrSurgeries";

export function isGoogleDriveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim() &&
      process.env.GOOGLE_DRIVE_TOKEN_ENCRYPTION_KEY?.trim()
  );
}

function getOAuthCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Google Drive OAuth credentials are not configured.");
  }
  return { clientId, clientSecret };
}

function getEncryptionKey(): Buffer {
  const raw = process.env.GOOGLE_DRIVE_TOKEN_ENCRYPTION_KEY?.trim();
  if (!raw) {
    throw new Error("GOOGLE_DRIVE_TOKEN_ENCRYPTION_KEY is not configured.");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptToken(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptToken(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted token format");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function getGoogleOAuthRedirectUri(requestOrigin: string): string {
  const cleanOrigin = requestOrigin.replace(/\/+$/, "");
  // Always use localhost origin during local development so state cookies match
  if (
    cleanOrigin.startsWith("http://localhost") ||
    cleanOrigin.startsWith("http://127.0.0.1")
  ) {
    return `${cleanOrigin}/api/integrations/google-drive/callback`;
  }
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  const base = configured || cleanOrigin;
  return `${base}/api/integrations/google-drive/callback`;
}

export function buildGoogleAuthUrl(params: {
  state: string;
  requestOrigin: string;
}): string {
  const { clientId } = getOAuthCredentials();
  const redirectUri = getGoogleOAuthRedirectUri(params.requestOrigin);
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_SCOPES);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", params.state);
  return url.toString();
}

export async function exchangeCodeForTokens(params: {
  code: string;
  requestOrigin: string;
}): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}> {
  const { clientId, clientSecret } = getOAuthCredentials();
  const redirectUri = getGoogleOAuthRedirectUri(params.requestOrigin);

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: params.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || "Failed to exchange Google OAuth code"
    );
  }
  if (!data.refresh_token) {
    throw new Error(
      "Google did not return a refresh token. Please revoke app access in Google Account settings and reconnect."
    );
  }

  const expiresIn = Number(data.expires_in) || 3600;
  return {
    accessToken: data.access_token as string,
    refreshToken: data.refresh_token as string,
    expiresAt: new Date(Date.now() + expiresIn * 1000),
  };
}

export async function fetchGoogleUserEmail(accessToken: string): Promise<string> {
  const res = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error("Failed to fetch Google account email");
  }
  const data = await res.json();
  if (!data.email) {
    throw new Error("Google account email not returned");
  }
  return String(data.email);
}

export async function revokeGoogleToken(token: string): Promise<void> {
  try {
    await fetch(`${GOOGLE_REVOKE_URL}?token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
  } catch {
    // Best-effort revocation
  }
}

export async function getUserGoogleDriveAccount(userId: string) {
  const db = getDb();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const [account] = await db
        .select()
        .from(userGoogleDriveAccounts)
        .where(eq(userGoogleDriveAccounts.userId, userId))
        .limit(1);
      return account ?? null;
    } catch (err) {
      if (attempt === 1) throw err;
    }
  }
  return null;
}

export async function hasConnectedGoogleDrive(userId: string): Promise<boolean> {
  if (!isGoogleDriveConfigured()) return false;
  const account = await getUserGoogleDriveAccount(userId);
  return Boolean(account);
}

export async function getValidGoogleAccessToken(userId: string): Promise<{
  accessToken: string;
  rootFolderId: string | null;
  googleEmail: string;
}> {
  const account = await getUserGoogleDriveAccount(userId);
  if (!account) {
    throw new Error("Google Drive is not connected for this user.");
  }

  // Reuse access token if still valid for at least 2 minutes
  const bufferMs = 2 * 60 * 1000;
  if (account.tokenExpiresAt.getTime() > Date.now() + bufferMs) {
    return {
      accessToken: decryptToken(account.encryptedAccessToken),
      rootFolderId: account.rootFolderId,
      googleEmail: account.googleEmail,
    };
  }

  // Refresh the access token
  const { clientId, clientSecret } = getOAuthCredentials();
  const refreshToken = decryptToken(account.encryptedRefreshToken);

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description ||
        data.error ||
        "Google Drive token refresh failed. Please reconnect Google Drive."
    );
  }

  const expiresIn = Number(data.expires_in) || 3600;
  const newExpiresAt = new Date(Date.now() + expiresIn * 1000);
  const db = getDb();

  await db
    .update(userGoogleDriveAccounts)
    .set({
      encryptedAccessToken: encryptToken(data.access_token as string),
      ...(data.refresh_token
        ? { encryptedRefreshToken: encryptToken(data.refresh_token as string) }
        : {}),
      tokenExpiresAt: newExpiresAt,
      updatedAt: new Date(),
    })
    .where(eq(userGoogleDriveAccounts.userId, userId));

  return {
    accessToken: data.access_token as string,
    rootFolderId: account.rootFolderId,
    googleEmail: account.googleEmail,
  };
}

function sanitizeDriveName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim() || "Untitled";
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export async function ensureDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  const safeName = sanitizeDriveName(folderName);
  const clauses = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${escapeDriveQueryValue(safeName)}'`,
    `trashed = false`,
  ];
  if (parentId) {
    clauses.push(`'${escapeDriveQueryValue(parentId)}' in parents`);
  }

  const searchUrl = new URL(`${GOOGLE_DRIVE_API}/files`);
  searchUrl.searchParams.set("q", clauses.join(" and "));
  searchUrl.searchParams.set("fields", "files(id, name)");
  searchUrl.searchParams.set("pageSize", "1");

  const searchRes = await fetch(searchUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (searchRes.ok) {
    const searchData = await searchRes.json();
    const existing = searchData.files?.[0]?.id;
    if (existing) return existing as string;
  }

  const createRes = await fetch(`${GOOGLE_DRIVE_API}/files?fields=id`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: safeName,
      mimeType: "application/vnd.google-apps.folder",
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });

  const created = await createRes.json();
  if (!createRes.ok || !created.id) {
    throw new Error(
      created.error?.message || `Failed to create Google Drive folder "${safeName}"`
    );
  }
  return created.id as string;
}

async function ensureUserRootFolder(
  userId: string,
  accessToken: string,
  existingRootFolderId: string | null
): Promise<string> {
  if (existingRootFolderId) {
    // Verify it still exists and is not trashed
    const checkRes = await fetch(
      `${GOOGLE_DRIVE_API}/files/${encodeURIComponent(existingRootFolderId)}?fields=id,trashed`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (checkRes.ok) {
      const meta = await checkRes.json();
      if (meta.id && !meta.trashed) {
        return meta.id as string;
      }
    }
  }

  const folderId = await ensureDriveFolder(accessToken, ROOT_FOLDER_NAME);
  const db = getDb();
  await db
    .update(userGoogleDriveAccounts)
    .set({ rootFolderId: folderId, updatedAt: new Date() })
    .where(eq(userGoogleDriveAccounts.userId, userId));
  return folderId;
}

export async function ensurePatientDriveFolder(params: {
  userId: string;
  hospitalName: string;
  patientName: string;
  mrnId?: string | null;
}): Promise<{ accessToken: string; patientFolderId: string }> {
  const { accessToken, rootFolderId } = await getValidGoogleAccessToken(params.userId);
  const rootId = await ensureUserRootFolder(params.userId, accessToken, rootFolderId);
  const hospitalFolderId = await ensureDriveFolder(
    accessToken,
    params.hospitalName,
    rootId
  );
  const patientLabel = params.mrnId
    ? `${params.patientName} (MRN ${params.mrnId})`
    : params.patientName;
  const patientFolderId = await ensureDriveFolder(
    accessToken,
    patientLabel,
    hospitalFolderId
  );
  return { accessToken, patientFolderId };
}

const CATEGORY_FOLDER_LABELS: Record<AttachmentCategory, string> = {
  LAB: "Labs",
  PRE_XRAY: "Pre-Reduction X-Rays",
  POST_XRAY: "Post-Reduction X-Rays",
  FOLLOWUP_XRAY: "Follow-up X-Rays",
  CT_VIDEO: "CT Videos",
  ECG: "ECG",
  ECHO: "Echo",
  FUNDING: "Funding",
};

export async function createGoogleDriveResumableUpload(params: {
  userId: string;
  hospitalName: string;
  patientName: string;
  mrnId?: string | null;
  category: AttachmentCategory;
  fileName: string;
  mimeType: string;
  origin: string;
}): Promise<{ uploadUrl: string }> {
  const { accessToken, patientFolderId } = await ensurePatientDriveFolder({
    userId: params.userId,
    hospitalName: params.hospitalName,
    patientName: params.patientName,
    mrnId: params.mrnId,
  });

  const categoryFolderId = await ensureDriveFolder(
    accessToken,
    CATEGORY_FOLDER_LABELS[params.category] || params.category,
    patientFolderId
  );

  const res = await fetch(
    `${GOOGLE_DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=id,name`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": params.mimeType || "application/octet-stream",
        Origin: params.origin,
      },
      body: JSON.stringify({
        name: sanitizeDriveName(params.fileName),
        parents: [categoryFolderId],
      }),
    }
  );

  const uploadUrl = res.headers.get("location");
  if (!res.ok || !uploadUrl) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Failed to initiate Google Drive upload (${res.status}): ${errText.slice(0, 200)}`
    );
  }

  return { uploadUrl };
}

export async function fetchGoogleDriveFileStream(
  ownerUserId: string,
  fileId: string,
  rangeHeader?: string | null
): Promise<Response> {
  const { accessToken } = await getValidGoogleAccessToken(ownerUserId);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
  };
  if (rangeHeader) {
    headers.Range = rangeHeader;
  }

  return fetch(
    `${GOOGLE_DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers }
  );
}

export async function deleteGoogleDriveFile(
  ownerUserId: string,
  fileId: string
): Promise<void> {
  const { accessToken } = await getValidGoogleAccessToken(ownerUserId);
  const res = await fetch(
    `${GOOGLE_DRIVE_API}/files/${encodeURIComponent(fileId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok && res.status !== 404) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Failed to delete Google Drive file (${res.status}): ${errText.slice(0, 200)}`
    );
  }
}

async function upsertTextFileInFolder(params: {
  accessToken: string;
  folderId: string;
  fileName: string;
  mimeType: string;
  targetMimeType?: string;
  content: string;
}): Promise<string> {
  const q = [
    `name = '${escapeDriveQueryValue(params.fileName)}'`,
    `'${escapeDriveQueryValue(params.folderId)}' in parents`,
    `trashed = false`,
  ].join(" and ");

  const searchUrl = new URL(`${GOOGLE_DRIVE_API}/files`);
  searchUrl.searchParams.set("q", q);
  searchUrl.searchParams.set("fields", "files(id)");
  searchUrl.searchParams.set("pageSize", "1");

  const searchRes = await fetch(searchUrl.toString(), {
    headers: { Authorization: `Bearer ${params.accessToken}` },
  });

  let existingId: string | null = null;
  if (searchRes.ok) {
    const data = await searchRes.json();
    existingId = data.files?.[0]?.id ?? null;
  }

  if (existingId) {
    const updateRes = await fetch(
      `${GOOGLE_DRIVE_UPLOAD_API}/files/${encodeURIComponent(existingId)}?uploadType=media&fields=id`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "Content-Type": params.mimeType,
        },
        body: params.content,
      }
    );
    if (!updateRes.ok) {
      throw new Error(`Failed to update ${params.fileName} in Google Drive`);
    }
    return existingId;
  }

  const boundary = `nemr_boundary_${crypto.randomBytes(8).toString("hex")}`;
  const metadata = JSON.stringify({
    name: params.fileName,
    parents: [params.folderId],
    mimeType: params.targetMimeType || params.mimeType,
  });

  const multipartBody = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    metadata,
    `--${boundary}`,
    `Content-Type: ${params.mimeType}`,
    "",
    params.content,
    `--${boundary}--`,
  ].join("\r\n");

  const createRes = await fetch(
    `${GOOGLE_DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  const created = await createRes.json();
  if (!createRes.ok || !created.id) {
    throw new Error(`Failed to create ${params.fileName} in Google Drive`);
  }
  return created.id as string;
}

function escapeHtml(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderPatientSummaryHtml(
  patient: typeof patients.$inferSelect,
  hospitalName: string
): string {
  const row = (label: string, value: string | number | boolean | null | undefined) => {
    const display =
      value === null || value === undefined || value === ""
        ? "—"
        : typeof value === "boolean"
          ? value
            ? "Yes"
            : "No"
          : String(value);
    return `<tr><th style="text-align:left;padding:6px 10px;border:1px solid #cbd5e1;background:#f8fafc;width:36%">${escapeHtml(label)}</th><td style="padding:6px 10px;border:1px solid #cbd5e1">${escapeHtml(display)}</td></tr>`;
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Patient Summary - ${escapeHtml(patient.patientName)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #0f172a; max-width: 820px; margin: 24px auto; padding: 0 16px; }
  h1 { color: #16325c; margin-bottom: 4px; }
  h2 { color: #16325c; font-size: 15px; margin-top: 20px; margin-bottom: 8px; border-bottom: 2px solid #16325c; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .meta { color: #475569; font-size: 12px; margin-bottom: 16px; }
</style>
</head>
<body>
  <h1>Preoperative Patient Summary</h1>
  <div class="meta">Hospital: ${escapeHtml(hospitalName)} &middot; Last updated: ${escapeHtml(new Date(patient.updatedAt).toISOString())}</div>

  <h2>1. Patient Identification &amp; Demographics</h2>
  <table>
    ${row("Patient Name", patient.patientName)}
    ${row("MRN / ID", patient.mrnId)}
    ${row("Age", patient.age)}
    ${row("Phone", patient.phoneNo)}
    ${row("Limb Dominance", patient.limbDominance)}
    ${row("Date of Admission", patient.dateOfAdmission)}
    ${row("Doctor Role", patient.doctorRole === "OTHER" ? patient.doctorRoleOther || "OTHER" : patient.doctorRole)}
  </table>

  <h2>2. Fracture Details &amp; Clinical History</h2>
  <table>
    ${row("Fracture Description", patient.fractureDescription)}
    ${row("Date of Fracture", patient.dateOfFracture)}
    ${row("Relevant Medical History", patient.relevantMedicalHistory)}
    ${row("Past Surgical History", patient.pastSurgicalHistory)}
  </table>

  <h2>3. Trauma Triage &amp; Comorbidity Screen</h2>
  <table>
    ${row("RTA FAST Scan Performed", patient.rtaFastScanPerformed)}
    ${row("RTA Surgically Free", patient.rtaSurgicallyFree)}
    ${row("Diabetes Status", patient.diabetesStatus)}
    ${row("HbA1c", patient.hba1c)}
  </table>

  <h2>4. Preoperative Investigations &amp; Imaging</h2>
  <table>
    ${row("Pre-Reduction X-Ray Reviewed", patient.preReductionXrayReviewed)}
    ${row("Post-Reduction X-Ray Reviewed", patient.postReductionXrayReviewed)}
    ${row("Follow-up X-Ray Reviewed", patient.followupXrayReviewed)}
    ${row("CT Scan Evaluated", patient.ctScanEvaluated)}
    ${row("Virology Checked", patient.virologyChecked)}
    ${row("Virology Results", [...(patient.virologyOptions || []), ...(patient.virologyOther ? [patient.virologyOther] : [])].join(", "))}
    ${LAB_TESTS.map((test) => row(test.units ? `${test.name} (${test.units})` : test.name, formatLabResult(test, patient.labResults ?? {}))).join("\n    ")}
    ${row("ECG Status", patient.ecgStatus)}
    ${row("Echo Performed", patient.echoPerformed)}
  </table>

  <h2>5. Anesthesia &amp; Logistics</h2>
  <table>
    ${row("Anesthetic Clearance", patient.anestheticClearance)}
    ${row("Anesthetist Name", patient.anesthetistName)}
    ${row("Funding Status", patient.fundingStatus)}
  </table>

  <h2>6. Case Summary</h2>
  <table>
    ${row("Case Summary", patient.caseSummary)}
  </table>
</body>
</html>`;
}

export async function syncPatientSummaryToGoogleDrive(params: {
  userId: string;
  hospitalName: string;
  patient: typeof patients.$inferSelect;
}): Promise<boolean> {
  if (!(await hasConnectedGoogleDrive(params.userId))) {
    return false;
  }

  try {
    const { accessToken, patientFolderId } = await ensurePatientDriveFolder({
      userId: params.userId,
      hospitalName: params.hospitalName,
      patientName: params.patient.patientName,
      mrnId: params.patient.mrnId,
    });

    const htmlPayload = renderPatientSummaryHtml(
      params.patient,
      params.hospitalName
    );

    await upsertTextFileInFolder({
      accessToken,
      folderId: patientFolderId,
      fileName: "Patient Summary",
      mimeType: "text/html",
      targetMimeType: "application/vnd.google-apps.document",
      content: htmlPayload,
    });

    return true;
  } catch (err) {
    console.error("Failed to sync patient summary to Google Drive:", err);
    return false;
  }
}
