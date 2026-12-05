import crypto from "crypto";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { hospitals, patients } from "@/db/schema";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function slugifyHospitalName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "hospital";
}

export async function generateUniqueHospitalSlug(name: string): Promise<string> {
  const db = getDb();
  const base = slugifyHospitalName(name);
  let candidate = base;
  let suffix = 2;

  for (let i = 0; i < 20; i++) {
    const existing = await db
      .select({ id: hospitals.id })
      .from(hospitals)
      .where(eq(hospitals.slug, candidate))
      .limit(1);
    if (existing.length === 0) return candidate;
    candidate = `${base}-${suffix++}`;
  }

  return `${base}-${crypto.randomBytes(2).toString("hex")}`;
}

const SHORT_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

function randomShortCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += SHORT_ALPHABET[bytes[i] % SHORT_ALPHABET.length];
  }
  return out;
}

export async function generateUniquePatientSlug(): Promise<string> {
  const db = getDb();
  for (let i = 0; i < 10; i++) {
    const candidate = `p-${randomShortCode(6)}`;
    const existing = await db
      .select({ id: patients.id })
      .from(patients)
      .where(eq(patients.slug, candidate))
      .limit(1);
    if (existing.length === 0) return candidate;
  }
  return `p-${crypto.randomBytes(4).toString("hex")}`;
}

export async function resolveHospital(idOrSlug: string) {
  const db = getDb();
  const condition = isUuid(idOrSlug)
    ? eq(hospitals.id, idOrSlug)
    : eq(hospitals.slug, idOrSlug.toLowerCase());

  const [row] = await db.select().from(hospitals).where(condition).limit(1);
  return row ?? null;
}

export async function resolvePatient(hospitalId: string, idOrSlug: string) {
  const db = getDb();
  const idCondition = isUuid(idOrSlug)
    ? eq(patients.id, idOrSlug)
    : eq(patients.slug, idOrSlug.toLowerCase());

  const [row] = await db
    .select()
    .from(patients)
    .where(
      and(
        idCondition,
        eq(patients.hospitalId, hospitalId),
        isNull(patients.deletedAt)
      )
    )
    .limit(1);
  return row ?? null;
}
