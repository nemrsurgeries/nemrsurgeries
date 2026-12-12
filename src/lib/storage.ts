import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  patientAttachments,
  userGoogleDriveAccounts,
  type StorageProvider,
} from "@/db/schema";

const LOCAL_UPLOAD_ROOT = path.join(process.cwd(), ".local-uploads");
const GB = 1024 * 1024 * 1024;

interface S3ProviderConfig {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  capBytes: number;
}

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  capBytes: number;
}

export interface ProviderUsageInfo {
  provider: Exclude<StorageProvider, "local" | "google_drive">;
  label: string;
  configured: boolean;
  usedBytes: number;
  capBytes: number;
  fileCount: number;
  percentUsed: number;
}

export type UploadInstruction =
  | {
      provider: StorageProvider;
      uploadType: "put";
      uploadUrl: string;
    }
  | {
      provider: "google_drive";
      uploadType: "google_drive_resumable";
      uploadUrl: string;
    }
  | {
      provider: "cloudinary";
      uploadType: "cloudinary_form";
      uploadUrl: string;
      formFields: Record<string, string>;
    };

function parseCapBytes(envVal: string | undefined, defaultGb: number): number {
  const n = Number(envVal);
  return Math.round((Number.isFinite(n) && n > 0 ? n : defaultGb) * GB);
}

function getB2Config(): S3ProviderConfig | null {
  const endpoint =
    process.env.B2_ENDPOINT ||
    (process.env.AWS_ENDPOINT_URL_S3?.includes("backblazeb2.com")
      ? process.env.AWS_ENDPOINT_URL_S3
      : "");
  const accessKeyId =
    process.env.B2_ACCESS_KEY_ID ||
    (endpoint === process.env.AWS_ENDPOINT_URL_S3
      ? process.env.AWS_ACCESS_KEY_ID || ""
      : "");
  const secretAccessKey =
    process.env.B2_SECRET_ACCESS_KEY ||
    (endpoint === process.env.AWS_ENDPOINT_URL_S3
      ? process.env.AWS_SECRET_ACCESS_KEY || ""
      : "");
  const region =
    process.env.B2_REGION || process.env.AWS_REGION || "us-east-005";
  const bucket =
    process.env.B2_BUCKET ||
    process.env.NEON_STORAGE_BUCKET ||
    "nemrsurgeries-patients";

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) return null;
  return {
    endpoint,
    region,
    accessKeyId,
    secretAccessKey,
    bucket,
    capBytes: parseCapBytes(process.env.B2_CAP_GB, 9.5),
  };
}

function getNeonStorageConfig(): S3ProviderConfig | null {
  const endpoint =
    process.env.NEON_STORAGE_ENDPOINT ||
    (process.env.AWS_ENDPOINT_URL_S3?.includes("neon.tech")
      ? process.env.AWS_ENDPOINT_URL_S3
      : "");
  const accessKeyId =
    process.env.NEON_STORAGE_ACCESS_KEY_ID ||
    (endpoint === process.env.AWS_ENDPOINT_URL_S3
      ? process.env.AWS_ACCESS_KEY_ID || ""
      : "");
  const secretAccessKey =
    process.env.NEON_STORAGE_SECRET_ACCESS_KEY ||
    (endpoint === process.env.AWS_ENDPOINT_URL_S3
      ? process.env.AWS_SECRET_ACCESS_KEY || ""
      : "");
  const region =
    process.env.NEON_STORAGE_REGION || process.env.AWS_REGION || "us-east-2";
  const bucket =
    process.env.NEON_STORAGE_BUCKET_NAME ||
    (endpoint === process.env.AWS_ENDPOINT_URL_S3
      ? process.env.NEON_STORAGE_BUCKET || "uploads"
      : "uploads");

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) return null;
  return {
    endpoint,
    region,
    accessKeyId,
    secretAccessKey,
    bucket,
    capBytes: parseCapBytes(process.env.NEON_STORAGE_CAP_GB, 4.5),
  };
}

function getCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  return {
    cloudName,
    apiKey,
    apiSecret,
    capBytes: parseCapBytes(process.env.CLOUDINARY_CAP_GB, 15),
  };
}

const s3Clients = new Map<string, S3Client>();

function getS3ClientFor(name: string, cfg: S3ProviderConfig): S3Client {
  const cacheKey = `${name}:${cfg.endpoint}:${cfg.accessKeyId}`;
  const existing = s3Clients.get(cacheKey);
  if (existing) return existing;

  const client = new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint,
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
  s3Clients.set(cacheKey, client);
  return client;
}

export function hasAnyCloudStorageConfigured(): boolean {
  return Boolean(
    getB2Config() || getCloudinaryConfig() || getNeonStorageConfig()
  );
}

// Keep backwards-compatible alias
export const isNeonObjectStorageConfigured = hasAnyCloudStorageConfigured;

function cloudinaryResourceType(mimeType: string): "image" | "video" | "raw" {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  return "raw";
}

function signCloudinaryParams(
  params: Record<string, string>,
  apiSecret: string
): string {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return crypto
    .createHash("sha1")
    .update(`${toSign}${apiSecret}`)
    .digest("hex");
}

function createCloudinarySignedUrl(
  publicId: string,
  mimeType: string,
  cfg: CloudinaryConfig
): string {
  const resourceType = cloudinaryResourceType(mimeType);
  // Cloudinary URL signature: base64url(sha1(toSign + apiSecret)).slice(0, 8)
  const rawHash = crypto
    .createHash("sha1")
    .update(`${publicId}${cfg.apiSecret}`)
    .digest("base64");
  const sig = rawHash
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
    .slice(0, 8);
  return `https://res.cloudinary.com/${cfg.cloudName}/${resourceType}/authenticated/s--${sig}--/${publicId}`;
}

export async function getStoragePoolUsage(): Promise<{
  providers: ProviderUsageInfo[];
  googleDrive: {
    usedBytes: number;
    fileCount: number;
    connectedUsers: number;
  };
  totalUsedBytes: number;
  totalCapBytes: number;
  totalFiles: number;
}> {
  const db = getDb();
  const [rows, driveCountRows] = await Promise.all([
    db
      .select({
        provider: patientAttachments.storageProvider,
        usedBytes: sql<string>`coalesce(sum(${patientAttachments.sizeBytes}), 0)::text`,
        fileCount: sql<number>`count(*)::int`,
      })
      .from(patientAttachments)
      .groupBy(patientAttachments.storageProvider),
    db
      .select({
        connectedUsers: sql<number>`count(*)::int`,
      })
      .from(userGoogleDriveAccounts),
  ]);

  const usageMap = new Map(
    rows.map((r) => [
      r.provider,
      { usedBytes: Number(r.usedBytes) || 0, fileCount: r.fileCount },
    ])
  );

  const b2 = getB2Config();
  const cloudinary = getCloudinaryConfig();
  const neonCfg = getNeonStorageConfig();

  const definitions: {
    provider: Exclude<StorageProvider, "local" | "google_drive">;
    label: string;
    configured: boolean;
    capBytes: number;
  }[] = [
    {
      provider: "b2",
      label: "Backblaze B2 (10 GB Free)",
      configured: Boolean(b2),
      capBytes: b2?.capBytes ?? Math.round(9.5 * GB),
    },
    {
      provider: "cloudinary",
      label: "Cloudinary (Free Pool)",
      configured: Boolean(cloudinary),
      capBytes: cloudinary?.capBytes ?? Math.round(15 * GB),
    },
    {
      provider: "neon",
      label: "Neon Object Storage",
      configured: Boolean(neonCfg),
      capBytes: neonCfg?.capBytes ?? Math.round(4.5 * GB),
    },
  ];

  const providers: ProviderUsageInfo[] = definitions.map((d) => {
    const stat = usageMap.get(d.provider) ?? { usedBytes: 0, fileCount: 0 };
    const percentUsed =
      d.capBytes > 0
        ? Math.min(100, Math.round((stat.usedBytes / d.capBytes) * 1000) / 10)
        : 0;
    return {
      ...d,
      usedBytes: stat.usedBytes,
      fileCount: stat.fileCount,
      percentUsed,
    };
  });

  const configuredProviders = providers.filter((p) => p.configured);
  const driveStat = usageMap.get("google_drive") ?? { usedBytes: 0, fileCount: 0 };
  const googleDrive = {
    usedBytes: driveStat.usedBytes,
    fileCount: driveStat.fileCount,
    connectedUsers: driveCountRows[0]?.connectedUsers ?? 0,
  };
  const totalUsedBytes =
    providers.reduce((sum, p) => sum + p.usedBytes, 0) + googleDrive.usedBytes;
  const totalCapBytes = configuredProviders.reduce(
    (sum, p) => sum + p.capBytes,
    0
  );
  const totalFiles =
    providers.reduce((sum, p) => sum + p.fileCount, 0) + googleDrive.fileCount;

  return { providers, googleDrive, totalUsedBytes, totalCapBytes, totalFiles };
}

export async function selectProviderForUpload(
  incomingBytes: number
): Promise<StorageProvider> {
  const { providers } = await getStoragePoolUsage();
  const configured = providers.filter((p) => p.configured);
  if (configured.length === 0) return "local";

  // Priority order: B2 -> Cloudinary -> Neon
  for (const p of configured) {
    if (p.usedBytes + incomingBytes <= p.capBytes) {
      return p.provider;
    }
  }

  // If all are near cap, pick the one with the most remaining room
  const sorted = [...configured].sort(
    (a, b) => b.capBytes - b.usedBytes - (a.capBytes - a.usedBytes)
  );
  return sorted[0].provider;
}

export async function createUploadInstruction(params: {
  key: string;
  contentType: string;
  sizeBytes: number;
}): Promise<UploadInstruction> {
  const provider = await selectProviderForUpload(params.sizeBytes);

  if (provider === "b2") {
    const cfg = getB2Config()!;
    const s3 = getS3ClientFor("b2", cfg);
    const uploadUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: cfg.bucket,
        Key: params.key,
        ContentType: params.contentType,
      }),
      { expiresIn: 900 }
    );
    return { provider: "b2", uploadType: "put", uploadUrl };
  }

  if (provider === "neon") {
    const cfg = getNeonStorageConfig()!;
    const s3 = getS3ClientFor("neon", cfg);
    const uploadUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: cfg.bucket,
        Key: params.key,
        ContentType: params.contentType,
      }),
      { expiresIn: 900 }
    );
    return { provider: "neon", uploadType: "put", uploadUrl };
  }

  if (provider === "cloudinary") {
    const cfg = getCloudinaryConfig()!;
    const resourceType = cloudinaryResourceType(params.contentType);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const publicId = params.key.replace(/\.[^.]+$/, "");
    const signedParams = {
      public_id: publicId,
      timestamp,
      type: "authenticated",
    };
    const signature = signCloudinaryParams(signedParams, cfg.apiSecret);
    return {
      provider: "cloudinary",
      uploadType: "cloudinary_form",
      uploadUrl: `https://api.cloudinary.com/v1_1/${cfg.cloudName}/${resourceType}/upload`,
      formFields: {
        api_key: cfg.apiKey,
        public_id: publicId,
        timestamp,
        type: "authenticated",
        signature,
      },
    };
  }

  return {
    provider: "local",
    uploadType: "put",
    uploadUrl: `/api/storage/local?key=${encodeURIComponent(params.key)}`,
  };
}

// Backwards-compatible wrapper used by test scripts
export async function createPresignedUploadUrl(params: {
  key: string;
  contentType: string;
}): Promise<{ uploadUrl: string; mode: "s3" | "local" }> {
  const inst = await createUploadInstruction({
    key: params.key,
    contentType: params.contentType,
    sizeBytes: 1024,
  });
  return {
    uploadUrl: inst.uploadUrl,
    mode: inst.provider === "local" ? "local" : "s3",
  };
}

export async function createPresignedDownloadUrl(
  key: string,
  provider: StorageProvider = "b2",
  mimeType = "application/octet-stream"
): Promise<string> {
  if (provider === "b2") {
    const cfg = getB2Config();
    if (cfg) {
      const s3 = getS3ClientFor("b2", cfg);
      return getSignedUrl(
        s3,
        new GetObjectCommand({ Bucket: cfg.bucket, Key: key }),
        { expiresIn: 3600 }
      );
    }
  }

  if (provider === "neon") {
    const cfg = getNeonStorageConfig();
    if (cfg) {
      const s3 = getS3ClientFor("neon", cfg);
      return getSignedUrl(
        s3,
        new GetObjectCommand({ Bucket: cfg.bucket, Key: key }),
        { expiresIn: 3600 }
      );
    }
  }

  if (provider === "cloudinary") {
    const cfg = getCloudinaryConfig();
    if (cfg) {
      const publicId = key.replace(/\.[^.]+$/, "");
      return createCloudinarySignedUrl(publicId, mimeType, cfg);
    }
  }

  return `/api/storage/local?key=${encodeURIComponent(key)}`;
}

export async function deleteStoredObject(
  key: string,
  provider: StorageProvider = "b2",
  mimeType = "application/octet-stream"
): Promise<void> {
  if (provider === "b2") {
    const cfg = getB2Config();
    if (cfg) {
      const s3 = getS3ClientFor("b2", cfg);
      await s3.send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }));
      return;
    }
  }

  if (provider === "neon") {
    const cfg = getNeonStorageConfig();
    if (cfg) {
      const s3 = getS3ClientFor("neon", cfg);
      await s3.send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }));
      return;
    }
  }

  if (provider === "cloudinary") {
    const cfg = getCloudinaryConfig();
    if (cfg) {
      const resourceType = cloudinaryResourceType(mimeType);
      const publicId = key.replace(/\.[^.]+$/, "");
      const timestamp = String(Math.floor(Date.now() / 1000));
      const signature = signCloudinaryParams(
        { public_id: publicId, timestamp, type: "authenticated" },
        cfg.apiSecret
      );
      const body = new URLSearchParams({
        api_key: cfg.apiKey,
        public_id: publicId,
        timestamp,
        type: "authenticated",
        signature,
      });
      await fetch(
        `https://api.cloudinary.com/v1_1/${cfg.cloudName}/${resourceType}/destroy`,
        { method: "POST", body }
      );
      return;
    }
  }

  const fullPath = resolveSafeLocalPath(key);
  await fs.rm(fullPath, { force: true });
}

export function resolveSafeLocalPath(key: string): string {
  const normalized = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, "");
  const resolved = path.resolve(LOCAL_UPLOAD_ROOT, normalized);
  if (!resolved.startsWith(path.resolve(LOCAL_UPLOAD_ROOT))) {
    throw new Error("Invalid storage key");
  }
  return resolved;
}

export async function saveLocalObject(key: string, data: Buffer): Promise<void> {
  const fullPath = resolveSafeLocalPath(key);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, data);
}

export async function readLocalObject(key: string): Promise<Buffer> {
  const fullPath = resolveSafeLocalPath(key);
  return fs.readFile(fullPath);
}
