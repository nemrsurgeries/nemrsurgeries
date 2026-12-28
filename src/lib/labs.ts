/**
 * Single source of truth for the laboratory table: the patient form, the
 * PDF, the print view and the Google Drive summary all render from this.
 */

export const LAB_FIELD_IDS = [
  "hb",
  "tlc",
  "plt",
  "pt",
  "ptt",
  "inr",
  "creatinine",
  "urea",
  "ast",
  "alt",
  "tbil",
  "bloodGroup",
  "crossmatch",
] as const;

export type LabFieldId = (typeof LAB_FIELD_IDS)[number];
/** Values are text, so "<0.1" or ">1000" can be recorded as reported. */
export type LabResults = Record<LabFieldId, string>;

export interface LabField {
  id: LabFieldId;
  label: string;
  unit?: string;
  /** When present the value is picked from this list instead of typed. */
  options?: string[];
}

export interface LabTest {
  id: string;
  name: string;
  /** Units line shown under the name on paper; empty when there are none. */
  units: string;
  fields: LabField[];
}

/** In the reading order of the paper form's two-column table. */
export const LAB_TESTS: LabTest[] = [
  {
    id: "cbc",
    name: "CBC",
    units: "Hb g/dL, TLC & Plt ×10³/µL",
    fields: [
      { id: "hb", label: "Hb", unit: "g/dL" },
      { id: "tlc", label: "TLC", unit: "×10³/µL" },
      { id: "plt", label: "Plt", unit: "×10³/µL" },
    ],
  },
  {
    id: "coagulation",
    name: "PT & PTT",
    units: "seconds",
    fields: [
      { id: "pt", label: "PT", unit: "sec" },
      { id: "ptt", label: "PTT", unit: "sec" },
    ],
  },
  {
    id: "inr",
    name: "INR",
    units: "ratio",
    fields: [{ id: "inr", label: "INR" }],
  },
  {
    id: "kidney",
    name: "Kidney Functions",
    units: "mg/dL",
    fields: [
      { id: "creatinine", label: "Creat", unit: "mg/dL" },
      { id: "urea", label: "Urea", unit: "mg/dL" },
    ],
  },
  {
    id: "liver",
    name: "Liver Functions",
    units: "AST & ALT U/L, TBil mg/dL",
    fields: [
      { id: "ast", label: "AST", unit: "U/L" },
      { id: "alt", label: "ALT", unit: "U/L" },
      { id: "tbil", label: "TBil", unit: "mg/dL" },
    ],
  },
  {
    id: "blood",
    name: "Blood Group & Crossmatch",
    units: "",
    fields: [
      {
        id: "bloodGroup",
        label: "Group",
        options: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
      },
      {
        id: "crossmatch",
        label: "Crossmatch",
        options: ["Compatible", "Incompatible"],
      },
    ],
  },
];

/** Every field present, so the form always has a string to bind to. */
export function normalizeLabResults(
  stored: Partial<Record<string, string>> | null | undefined
): LabResults {
  return Object.fromEntries(
    LAB_FIELD_IDS.map((id) => [id, stored?.[id] ?? ""])
  ) as LabResults;
}

/** Only the filled-in values, trimmed, for storage. */
export function compactLabResults(results: LabResults): Partial<LabResults> {
  return Object.fromEntries(
    LAB_FIELD_IDS.map((id) => [id, results[id].trim()]).filter(([, v]) => v)
  );
}

/** e.g. "Hb 12.7 / TLC 4.6 / Plt —"; empty when nothing was entered. */
export function formatLabResult(
  test: LabTest,
  results: Partial<LabResults>
): string {
  const value = (f: LabField) => results[f.id]?.trim() ?? "";
  if (!test.fields.some(value)) return "";
  if (test.fields.length === 1) return value(test.fields[0]);
  return test.fields.map((f) => `${f.label} ${value(f) || "—"}`).join(" / ");
}

/** The table's rows: tests in pairs, left and right half. */
export const LAB_TEST_ROWS: LabTest[][] = [0, 2, 4].map((i) =>
  LAB_TESTS.slice(i, i + 2)
);
