import path from "path";
import type { ReactNode } from "react";
import {
  Document,
  Font,
  Image,
  Link,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import QRCode from "qrcode";
import type { AttachmentCategory } from "@/db/schema";
import {
  CASE_STATUS_META,
  formatDoctorCaseRole,
  FUNDING_OPTIONS,
} from "@/lib/constants";
import { formatDocumentCode } from "@/lib/document-code";
import { buildAppendixItems, formatAttachmentChipLabel } from "@/lib/paper-labels";
import { formatLabResult, LAB_TEST_ROWS, type LabResults } from "@/lib/labs";
import { computeReadiness } from "@/lib/readiness";
import type { PatientFormData } from "@/components/PatientFormClient";
import type { PaperAttachmentItem } from "@/components/PatientPaperPdfView";

const fontFile = (name: string) =>
  path.join(process.cwd(), "src", "assets", "fonts", name);

Font.register({
  family: "Jakarta",
  fonts: [
    { src: fontFile("jakarta-400.ttf"), fontWeight: 400 },
    { src: fontFile("jakarta-700.ttf"), fontWeight: 700 },
    { src: fontFile("jakarta-800.ttf"), fontWeight: 800 },
  ],
});
Font.register({
  family: "CairoArabic",
  fonts: [
    { src: fontFile("cairo-arabic-400.ttf"), fontWeight: 400 },
    { src: fontFile("cairo-arabic-700.ttf"), fontWeight: 700 },
  ],
});
// Last resort for symbols the other two lack (≥, →, ½ ...).
Font.register({
  family: "DejaVu",
  fonts: [
    { src: fontFile("DejaVuSans.ttf"), fontWeight: 400 },
    { src: fontFile("DejaVuSans-Bold.ttf"), fontWeight: 700 },
  ],
});
// Never split names or clinical terms with a hyphen.
Font.registerHyphenationCallback((word) => [word]);

const NAVY = "#16325c";
const INK = "#0f172a";
const MUTED = "#64748b";
const LINE = "#cbd5e1";
const SKY = "#7dd3fc";

const s = StyleSheet.create({
  page: {
    paddingTop: 12,
    paddingBottom: 30,
    paddingHorizontal: 30,
    fontFamily: ["Jakarta", "CairoArabic", "DejaVu"],
    fontSize: 8.5,
    color: INK,
  },
  bold: { fontWeight: 700 },
  row: { flexDirection: "row" },
  banner: {
    backgroundColor: NAVY,
    borderRadius: 4,
    paddingVertical: 3,
    paddingLeft: 14,
    paddingRight: 5,
    color: "#ffffff",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  seal: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 10,
    color: "#ffffff",
    textDecoration: "none",
  },
  sealText: { fontSize: 6, fontWeight: 700, textAlign: "right", marginRight: 5 },
  bannerTitle: { fontSize: 13, fontWeight: 800 },
  bannerSub: { fontSize: 8, color: "#bae6fd", marginTop: 3 },
  readiness: {
    marginTop: 6,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 4,
    paddingVertical: 4,
    paddingHorizontal: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badge: {
    fontSize: 8,
    fontWeight: 700,
    backgroundColor: NAVY,
    color: "#ffffff",
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 6,
    marginLeft: 6,
  },
  section: {
    marginTop: 5,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  heading: {
    fontSize: 9,
    fontWeight: 800,
    color: NAVY,
    borderBottomWidth: 1,
    borderBottomColor: "#38a0d8",
    paddingBottom: 2,
    marginBottom: 4,
  },
  fieldValue: {
    flex: 1,
    borderBottomWidth: 1,
    borderBottomStyle: "dotted",
    borderBottomColor: "#94a3b8",
    marginLeft: 4,
    paddingHorizontal: 3,
    paddingBottom: 1,
  },
  box: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: LINE,
    borderRadius: 3,
    paddingVertical: 4,
    paddingHorizontal: 6,
    marginTop: 3,
    minHeight: 18,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    marginTop: 5,
    paddingTop: 5,
  },
  chip: {
    borderWidth: 1,
    borderColor: SKY,
    backgroundColor: "#f0f9ff",
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 5,
    marginRight: 4,
    marginTop: 3,
    fontSize: 8,
    fontWeight: 700,
    color: NAVY,
    textDecoration: "underline",
  },
  labCell: {
    borderRightWidth: 1,
    borderRightColor: LINE,
    paddingHorizontal: 5,
    paddingVertical: 2,
    justifyContent: "center",
  },
  footer: {
    position: "absolute",
    bottom: 11,
    left: 30,
    right: 30,
    borderTopWidth: 1,
    borderTopColor: LINE,
    paddingTop: 5,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7,
    color: MUTED,
  },
  card: {
    width: "48.8%",
    marginTop: 10,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 4,
    textDecoration: "none",
    color: INK,
  },
  cardMedia: {
    height: 178,
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
    padding: 4,
  },
  cardCaption: {
    borderTopWidth: 1,
    borderTopColor: LINE,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
});

function Tick({ checked }: { checked: boolean }) {
  return (
    <View
      style={{
        width: 10,
        height: 10,
        borderWidth: 1,
        borderRadius: 2,
        borderColor: checked ? NAVY : MUTED,
        backgroundColor: checked ? NAVY : "#ffffff",
      }}
    >
      {checked && (
        <Svg viewBox="0 0 10 10" style={{ width: 8, height: 8 }}>
          <Path
            d="M2 5.2 L4.2 7.4 L8 2.8"
            stroke="#ffffff"
            strokeWidth={1.6}
            fill="none"
          />
        </Svg>
      )}
    </View>
  );
}

function Checkbox({
  checked,
  children,
}: {
  checked: boolean;
  children: ReactNode;
}) {
  return (
    <View style={[s.row, { alignItems: "center", marginTop: 3, marginRight: 12 }]}>
      <Tick checked={checked} />
      <Text style={{ marginLeft: 5 }}>{children}</Text>
    </View>
  );
}

/** Muted note after a label whose section has no attachments. */
function NoFiles({ items }: { items: PaperAttachmentItem[] }) {
  if (items.length > 0) return null;
  return <Text style={{ color: "#94a3b8", fontSize: 7.5 }}>{"  No files"}</Text>;
}

/** The paper form's lab table; tests without a value stay blank and unticked. */
function LabTable({ results }: { results: LabResults }) {
  const rowStyle = [s.row, { borderBottomWidth: 1, borderBottomColor: LINE }];
  return (
    <View
      style={{
        marginTop: 4,
        borderTopWidth: 1,
        borderLeftWidth: 1,
        borderColor: LINE,
        fontSize: 8,
      }}
    >
      <View
        style={[
          ...rowStyle,
          { backgroundColor: "#f0f9ff", color: NAVY, fontWeight: 700, fontSize: 7.5 },
        ]}
      >
        {LAB_TEST_ROWS[0].map((test) => (
          <View key={test.id} style={[s.row, { width: "50%" }]}>
            <Text style={[s.labCell, { width: "40%" }]}>Investigation</Text>
            <Text style={[s.labCell, { width: "48%" }]}>Result</Text>
            <Text style={[s.labCell, { width: "12%", paddingHorizontal: 3 }]}>Done</Text>
          </View>
        ))}
      </View>
      {LAB_TEST_ROWS.map((tests) => (
        <View key={tests[0].id} style={rowStyle}>
          {tests.map((test) => {
            const result = formatLabResult(test, results);
            return (
              <View key={test.id} style={[s.row, { width: "50%" }]}>
                <View style={[s.labCell, { width: "40%" }]}>
                  <Text style={s.bold}>{test.name}</Text>
                  {test.units ? (
                    <Text style={{ fontSize: 6, color: MUTED }}>{test.units}</Text>
                  ) : null}
                </View>
                <View style={[s.labCell, { width: "48%" }]}>
                  <Text style={s.bold}>{result || " "}</Text>
                </View>
                <View style={[s.labCell, { width: "12%", alignItems: "center" }]}>
                  <Tick checked={Boolean(result)} />
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Field({
  label,
  value,
  suffix,
  width,
}: {
  label: string;
  value?: string | null;
  suffix?: string;
  width: string | number;
}) {
  return (
    <View style={[s.row, { width, paddingRight: 10, marginBottom: 2 }]}>
      <Text style={s.bold}>{label}</Text>
      <Text style={s.fieldValue}>{value?.trim() || " "}</Text>
      {suffix && <Text style={{ marginLeft: 4 }}>{suffix}</Text>}
    </View>
  );
}

/** Rough check for free text too tall to be kept on a single page. */
function isVeryLong(text: string): boolean {
  const lines = text
    .split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 55)), 0);
  return lines > 40;
}

/** Moves to the next page as a whole instead of being cut, unless `splittable`. */
function Section({
  title,
  splittable = false,
  children,
}: {
  title: string;
  splittable?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={s.section} wrap={splittable}>
      <Text style={s.heading}>{title.toUpperCase()}</Text>
      {children}
    </View>
  );
}

function TextBox({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginBottom: 3 }}>
      <Text style={s.bold}>{label}</Text>
      <Text style={s.box}>{value.trim() || "—"}</Text>
    </View>
  );
}

function Chips({ items }: { items: PaperAttachmentItem[] }) {
  if (items.length === 0) return null;
  return (
    <View style={[s.row, { flexWrap: "wrap" }]}>
      {items.map((att, i) => (
        <Link key={att.id} src={att.permanentUrl} style={s.chip}>
          {formatAttachmentChipLabel(att, i)}
        </Link>
      ))}
    </View>
  );
}

/** Drawn as vectors, so it stays sharp when printed. */
function QrCode({ value, size }: { value: string; size: number }) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
  const quiet = 4;
  const total = modules.size + quiet * 2;
  let d = "";
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      // Slightly oversized, so neighbours overlap instead of leaving hairlines.
      if (modules.get(y, x)) d += `M${x + quiet} ${y + quiet}h1.04v1.04h-1.04z`;
    }
  }
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      style={{ backgroundColor: "#ffffff", borderRadius: 2 }}
    >
      <Path d={d} fill="#000000" />
    </Svg>
  );
}

export interface PatientPaperDocumentProps {
  title: string;
  hospitalName: string;
  hospitalLocation: string | null;
  patient: PatientFormData;
  attachments: PaperAttachmentItem[];
  includeAppendix: boolean;
  /** JPEG previews by attachment id. */
  previews: Map<string, Buffer>;
  /** Unique code of this copy; `verifyUrl/code` confirms it is genuine. */
  code: string;
  issuedAt: Date;
  verifyUrl: string;
}

function PatientPaperDocument({
  title,
  hospitalName,
  hospitalLocation,
  patient,
  attachments,
  includeAppendix,
  previews,
  code,
  issuedAt,
  verifyUrl,
}: PatientPaperDocumentProps) {
  const byCategory = (cat: AttachmentCategory) =>
    attachments.filter((a) => a.category === cat);

  const parsedAge = patient.age.trim() ? Number(patient.age) : NaN;
  const readiness = computeReadiness({
    age: Number.isNaN(parsedAge) ? null : parsedAge,
    preReductionXrayReviewed: patient.preReductionXrayReviewed,
    virologyChecked: patient.virologyChecked,
    ecgStatus: patient.ecgStatus,
    echoPerformed: patient.echoPerformed,
    anestheticClearance: patient.anestheticClearance,
    fundingStatus: patient.fundingStatus,
  });

  const statusLabel =
    patient.caseStatus && patient.caseStatus !== "PRE_OP"
      ? CASE_STATUS_META[patient.caseStatus]?.label
      : null;
  const role = formatDoctorCaseRole(patient.doctorRole, patient.doctorRoleOther);
  const exportedAt = issuedAt.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Africa/Cairo",
  });
  const location = hospitalLocation?.trim() ?? "";
  const locationIsUrl = /^https?:\/\//i.test(location);
  const ecgLabel = { NORMAL: "Normal", ABNORMAL: "Abnormal", NOT_DONE: "Not Done" }[
    patient.ecgStatus
  ];

  const codeUrl = `${verifyUrl}/${code}`;
  const seal = (
    <Link src={codeUrl} style={s.seal}>
      <Text style={s.sealText}>{"SCAN TO\nVERIFY"}</Text>
      <QrCode value={codeUrl} size={42} />
    </Link>
  );
  const footer = (
    <View style={s.footer} fixed>
      <Text style={{ flex: 1, paddingRight: 8 }}>
        <Text style={s.bold}>Issued by NemrSurgeries</Text> • Verify:{" "}
        <Link src={codeUrl} style={{ color: NAVY }}>
          {verifyUrl.replace(/^https?:\/\//, "")}
        </Link>{" "}
        • Code: <Text style={s.bold}>{formatDocumentCode(code)}</Text> • Confidential
      </Text>
      <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );

  return (
    <Document title={title} author={hospitalName} creator="NemrSurgeries"
      subject={`Issued by NemrSurgeries. Verify at ${codeUrl}`}
      language="en"
    >
      <Page size="A4" style={s.page}>
        <View style={s.banner}>
          <View style={{ flex: 1 }}>
            <Text style={s.bannerTitle}>
              PREOPERATIVE PATIENT PREPARATION & WORKFLOW FORM
            </Text>
            <Text style={s.bannerSub}>
              Department of Orthopedics • {hospitalName}
              {location && !locationIsUrl ? ` (${location})` : ""}
              {locationIsUrl ? " • " : ""}
              {locationIsUrl ? (
                <Link src={location} style={{ color: "#e0f2fe" }}>
                  Hospital Map
                </Link>
              ) : (
                ""
              )}
              {" • Mandatory Pre-Op Assessment"}
            </Text>
          </View>
          {seal}
        </View>

        <View
          style={[
            s.readiness,
            readiness.ready
              ? { borderColor: "#059669", backgroundColor: "#ecfdf5", color: "#064e3b" }
              : { borderColor: "#f59e0b", backgroundColor: "#fffbeb", color: "#78350f" },
          ]}
        >
          <Text style={{ flex: 1 }}>
            <Text style={s.bold}>
              {readiness.ready
                ? "READY FOR OR"
                : `NOT READY FOR OR (${readiness.done}/${readiness.total} checks complete):`}
            </Text>
            {readiness.ready
              ? ` — all ${readiness.total} pre-op checks complete`
              : ` ${readiness.missing.map((m) => m.message).join(" · ")}`}
          </Text>
          {statusLabel ? (
            <Text style={s.badge}>{statusLabel}</Text>
          ) : null}
          {patient.scheduledSurgeryDate ? (
            <Text style={s.badge}>OR: {patient.scheduledSurgeryDate}</Text>
          ) : null}
        </View>

        <Section title="1. Patient Identification & Clinical Demographics">
          <View style={s.row}>
            <Field label="Patient Name:" value={patient.patientName} width="54%" />
            <Field label="Age:" value={patient.age} suffix="Yrs" width="16%" />
            <Field label="Phone No:" value={patient.phoneNo} width="30%" />
          </View>
          <View style={s.row}>
            <View style={[s.row, { width: "40%" }]}>
              <Text style={[s.bold, { marginTop: 3, marginRight: 6 }]}>
                Limb / Dominance:
              </Text>
              <Checkbox checked={patient.limbDominance === "RIGHT"}>Right</Checkbox>
              <Checkbox checked={patient.limbDominance === "LEFT"}>Left</Checkbox>
            </View>
            <Field label="Date of Admission:" value={patient.dateOfAdmission} width="30%" />
            <Field label="MRN / ID:" value={patient.mrnId} width="30%" />
          </View>
        </Section>

        <Section
          title="2. Fracture Details & Clinical History"
          splittable={[
            patient.fractureDescription,
            patient.relevantMedicalHistory,
            patient.pastSurgicalHistory,
          ].some(isVeryLong)}
        >
          <View style={s.row}>
            <View style={{ width: "50%", paddingRight: 8 }}>
              <TextBox
                label="Fracture Description & Classification:"
                value={patient.fractureDescription}
              />
              <Field label="Date of Fracture:" value={patient.dateOfFracture} width="100%" />
            </View>
            <View style={{ width: "50%", paddingLeft: 8 }}>
              <TextBox
                label="Relevant Medical History:"
                value={patient.relevantMedicalHistory}
              />
              <TextBox
                label="Past Surgical History:"
                value={patient.pastSurgicalHistory}
              />
            </View>
          </View>
        </Section>

        <Section title="3. Trauma Triage & Comorbidity Screen">
          <View style={s.row}>
            <View style={{ width: "50%" }}>
              <Text style={s.bold}>Road Traffic Accident (RTA) Screen:</Text>
              <Checkbox checked={patient.rtaFastScanPerformed}>
                FAST Scan Performed
              </Checkbox>
              <Checkbox checked={patient.rtaSurgicallyFree}>
                Surgically Free of Abd / Chest Trauma
              </Checkbox>
            </View>
            <View style={{ width: "50%", paddingLeft: 8 }}>
              <Text style={s.bold}>Diabetes Mellitus Status:</Text>
              <View style={[s.row, { alignItems: "center" }]}>
                <Checkbox checked={patient.diabetesStatus === "NON_DIABETIC"}>
                  Non-Diabetic
                </Checkbox>
                <Checkbox checked={patient.diabetesStatus === "DIABETIC"}>
                  Diabetic
                </Checkbox>
                <View style={{ marginTop: 5 }}>
                  <Field
                    label="HbA1c:"
                    value={patient.diabetesStatus === "DIABETIC" ? patient.hba1c : ""}
                    suffix="%"
                    width={95}
                  />
                </View>
              </View>
            </View>
          </View>
        </Section>

        <Section title="4. Preoperative Investigations & Laboratory Results">
          <View style={s.row}>
            <Text style={{ marginTop: 3, marginRight: 8 }}>
              <Text style={s.bold}>A. Laboratory Profile </Text>
              <Text style={{ color: MUTED }}>(tap to open reports)</Text>
            </Text>
            <View style={{ flex: 1 }}>
              <Chips items={byCategory("LAB")} />
            </View>
          </View>
          <LabTable results={patient.labResults} />

          <View style={s.divider}>
            <Text>
              <Text style={s.bold}>B. Radiological & Imaging Profile </Text>
              <Text style={{ color: MUTED }}>(tap to open X-rays / CT videos)</Text>
            </Text>
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {(
                [
                  ["PRE_XRAY", patient.preReductionXrayReviewed, "Pre-Reduction X-Ray Reviewed"],
                  ["POST_XRAY", patient.postReductionXrayReviewed, "Post-Reduction X-Ray Reviewed"],
                  ["FOLLOWUP_XRAY", patient.followupXrayReviewed, "New / Follow-up X-Ray Reviewed"],
                  ["CT_VIDEO", patient.ctScanEvaluated, "CT Scan Performed / Evaluated"],
                ] as const
              ).map(([category, checked, label]) => (
                <View key={category} style={{ width: "50%", paddingRight: 2, marginTop: 3 }}>
                  <Checkbox checked={checked}>
                    {label}
                    <NoFiles items={byCategory(category)} />
                  </Checkbox>
                  <View style={{ paddingLeft: 15 }}>
                    <Chips items={byCategory(category)} />
                  </View>
                </View>
              ))}
            </View>
            <View style={{ marginTop: 4 }}>
              <Checkbox checked={patient.virologyChecked}>
                <Text style={s.bold}>Virology Checked: </Text>
                {patient.virologyChecked
                  ? (patient.virologyOptions.length > 0
                      ? patient.virologyOptions.join(", ")
                      : "Checked (No specific markers selected)") +
                    (patient.virologyOther ? ` — ${patient.virologyOther}` : "")
                  : "Not checked"}
              </Checkbox>
            </View>
          </View>

          <View style={s.divider}>
            <Text style={s.bold}>C. Cardiac & Special Workup</Text>
            <View style={s.row}>
              <View style={[s.row, { width: "50%", paddingRight: 8, flexWrap: "wrap" }]}>
                <Checkbox checked={patient.ecgStatus !== "NOT_DONE"}>
                  ECG Performed & Evaluated{" "}
                  <Text style={[s.bold, { color: NAVY }]}>({ecgLabel})</Text>
                  <NoFiles items={byCategory("ECG")} />
                </Checkbox>
                <Chips items={byCategory("ECG")} />
              </View>
              <View style={{ width: "50%" }}>
                <Checkbox checked={patient.echoPerformed}>
                  {"Echocardiography (Mandatory if Age > 60 yrs)"}
                  <NoFiles items={byCategory("ECHO")} />
                </Checkbox>
                <View style={{ paddingLeft: 15 }}>
                  {readiness.echoRequired ? (
                    <Text style={[s.bold, { color: "#b91c1c", marginTop: 3 }]}>
                      Required: patient age is over 60 years
                    </Text>
                  ) : null}
                  <Chips items={byCategory("ECHO")} />
                </View>
              </View>
            </View>
          </View>
        </Section>

        <Section title="5. Anesthesia Fitness & Administrative Logistics">
          <View style={s.row}>
            <View style={{ width: "38%", paddingRight: 12 }}>
              <Text style={s.bold}>Anesthetic Clearance:</Text>
              <View style={s.row}>
                <Checkbox checked={patient.anestheticClearance === "APPROVED"}>
                  Approved (Fit)
                </Checkbox>
                <Checkbox checked={patient.anestheticClearance === "PENDING_NOT_FIT"}>
                  Pending / Not Fit
                </Checkbox>
              </View>
              {/* Left blank on purpose: signed by hand. */}
              <Text style={[s.bold, { marginTop: 5 }]}>
                Anesthetist Name & Signature:
              </Text>
              <View
                style={{
                  height: 24,
                  borderBottomWidth: 1,
                  borderBottomStyle: "dotted",
                  borderBottomColor: MUTED,
                }}
              />
            </View>
            <View style={{ width: "62%" }}>
              <Text style={s.bold}>Funding / Financial Status:</Text>
              <View style={[s.row, { flexWrap: "wrap" }]}>
                {FUNDING_OPTIONS.map((opt) => (
                  <View key={opt.value} style={{ width: "50%" }}>
                    <Checkbox checked={patient.fundingStatus === opt.value}>
                      {opt.label} ({opt.arabic})
                    </Checkbox>
                  </View>
                ))}
              </View>
              <Chips items={byCategory("FUNDING")} />
            </View>
          </View>
        </Section>

        <Section
          title="6. Case Summary & Surgical Plan"
          splittable={isVeryLong(patient.caseSummary)}
        >
          <Text style={[s.box, { marginTop: 0, minHeight: 22 }]}>
            {patient.caseSummary.trim() || "—"}
          </Text>
          <View
            style={[
              s.row,
              { justifyContent: "space-between", marginTop: 5, fontSize: 7.5, color: MUTED },
            ]}
          >
            <Text style={{ flex: 1 }}>
              Prepared by: <Text style={s.bold}>{patient.createdByName || "—"}</Text>
              {role ? ` (${role})` : ""}
              {patient.updatedByName ? ` • Updated by: ${patient.updatedByName}` : ""}
            </Text>
            <Text>Exported: {exportedAt}</Text>
          </View>
        </Section>
        {footer}
      </Page>

      {includeAppendix && attachments.length > 0 ? (
        <Page size="A4" style={s.page}>
          <View style={s.banner}>
            <View style={{ flex: 1 }}>
              <Text style={[s.bannerTitle, { fontSize: 11 }]}>
                CLINICAL MEDIA & ATTACHMENTS APPENDIX
              </Text>
              <Text style={s.bannerSub}>
                {hospitalName} • Patient: {patient.patientName}
                {patient.mrnId ? ` (MRN: ${patient.mrnId})` : ""} • Tap any item to
                open it in full resolution
              </Text>
            </View>
            <Text style={s.bold}>
              {attachments.length} {attachments.length === 1 ? "File" : "Files"}
            </Text>
            {seal}
          </View>
          <View style={[s.row, { flexWrap: "wrap", justifyContent: "space-between" }]}>
            {buildAppendixItems(attachments).map(({ att, section, label, fileName }) => {
              const preview = previews.get(att.id);
              const placeholder = att.mimeType.startsWith("video/")
                ? "Tap to play video"
                : att.mimeType.startsWith("image/")
                ? "Preview unavailable — tap to open image"
                : "Tap to open document";
              return (
                <Link key={att.id} src={att.permanentUrl} style={s.card} wrap={false}>
                  <View style={s.cardMedia}>
                    {preview ? (
                      // eslint-disable-next-line jsx-a11y/alt-text
                      <Image
                        src={{ data: preview, format: "jpg" }}
                        style={{ width: "100%", height: "100%", objectFit: "contain" }}
                      />
                    ) : (
                      <Text style={[s.bold, { color: NAVY }]}>{placeholder}</Text>
                    )}
                  </View>
                  <View style={s.cardCaption}>
                    <Text style={{ fontSize: 7, color: MUTED }}>{section}</Text>
                    <Text style={[s.bold, { color: NAVY, marginTop: 1 }]}>
                      {label}
                      {fileName ? ` • ${fileName}` : ""}
                    </Text>
                  </View>
                </Link>
              );
            })}
          </View>
          {footer}
        </Page>
      ) : null}
    </Document>
  );
}

export function renderPatientPaperPdf(
  props: PatientPaperDocumentProps
): Promise<Buffer> {
  return renderToBuffer(<PatientPaperDocument {...props} />);
}
