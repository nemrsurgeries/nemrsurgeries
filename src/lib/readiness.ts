import type {
  AnestheticClearance,
  EcgStatus,
  FundingStatus,
} from "@/db/schema";

/**
 * Single source of truth for "is this patient ready for the OR?".
 * Used by the hospital workspace list, its filters, and the patient
 * profile summary header so every screen agrees.
 */

export type ReadinessSection = "sec-labs" | "sec-anesthesia";

export interface ReadinessInput {
  age: number | null;
  preReductionXrayReviewed: boolean;
  virologyChecked: boolean;
  ecgStatus: EcgStatus;
  echoPerformed: boolean;
  anestheticClearance: AnestheticClearance | "" | null;
  fundingStatus: FundingStatus | "" | null;
}

export interface ReadinessItem {
  id: "pre_xray" | "virology" | "ecg" | "echo" | "anesthesia" | "funding";
  /** Short label for compact lists, e.g. "ECG". */
  short: string;
  done: boolean;
  /** Human-readable reason shown when the item is not done. */
  message: string;
  /** Form section id to jump to when fixing this item. */
  section: ReadinessSection;
}

export interface Readiness {
  ready: boolean;
  done: number;
  total: number;
  pct: number;
  items: ReadinessItem[];
  missing: ReadinessItem[];
  echoRequired: boolean;
}

export const ECHO_AGE_THRESHOLD = 60;

export function isEchoRequired(age: number | null): boolean {
  return age !== null && !Number.isNaN(age) && age > ECHO_AGE_THRESHOLD;
}

export function computeReadiness(p: ReadinessInput): Readiness {
  const echoNeeded = isEchoRequired(p.age);

  const items: ReadinessItem[] = [
    {
      id: "pre_xray",
      short: "Pre-op X-ray",
      done: p.preReductionXrayReviewed,
      message: "Pre-reduction X-ray not reviewed",
      section: "sec-labs",
    },
    {
      id: "virology",
      short: "Virology",
      done: p.virologyChecked,
      message: "Virology screening not done",
      section: "sec-labs",
    },
    {
      id: "ecg",
      short: "ECG",
      done: p.ecgStatus !== "NOT_DONE",
      message: "ECG not done",
      section: "sec-labs",
    },
    {
      id: "echo",
      short: "Echo",
      done: echoNeeded ? p.echoPerformed : true,
      message: `Echo required (age ${p.age ?? "?"} > ${ECHO_AGE_THRESHOLD})`,
      section: "sec-labs",
    },
    {
      id: "anesthesia",
      short: "Anesthesia",
      done: p.anestheticClearance === "APPROVED",
      message:
        p.anestheticClearance === "PENDING_NOT_FIT"
          ? "Anesthesia clearance pending / not fit"
          : "Anesthesia clearance not recorded",
      section: "sec-anesthesia",
    },
    {
      id: "funding",
      short: "Funding",
      done: Boolean(p.fundingStatus && p.fundingStatus !== "PRIVATE_PENDING"),
      message:
        p.fundingStatus === "PRIVATE_PENDING"
          ? "Funding: payment pending (لسة)"
          : "Funding status not recorded",
      section: "sec-anesthesia",
    },
  ];

  const missing = items.filter((i) => !i.done);
  const done = items.length - missing.length;

  return {
    ready: missing.length === 0,
    done,
    total: items.length,
    pct: Math.round((done / items.length) * 100),
    items,
    missing,
    echoRequired: echoNeeded && !p.echoPerformed,
  };
}

/** Whole days from an ISO date (YYYY-MM-DD) until today, or null. */
export function daysSince(isoDate: string | null | undefined): number | null {
  if (!isoDate) return null;
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return null;
  const then = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - then) / 86_400_000);
  return diff >= 0 ? diff : null;
}
