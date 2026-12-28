import type {
  AttachmentCategory,
  CaseStatus,
  DoctorCaseRole,
  FundingStatus,
} from "@/db/schema";

export const ATTACHMENT_CATEGORY_META: Record<
  AttachmentCategory,
  {
    label: string;
    accept: string;
    helper: string;
  }
> = {
  LAB: {
    label: "Laboratory Profile (Images / PDFs)",
    accept: "image/*,application/pdf",
    helper: "Upload multiple lab images or PDF reports (CBC, INR, LFT, RFT, PT/PTT, Blood Group).",
  },
  PRE_XRAY: {
    label: "Pre-Reduction X-Ray",
    accept: "image/*",
    helper: "Upload multiple pre-reduction X-ray images.",
  },
  POST_XRAY: {
    label: "Post-Reduction X-Ray",
    accept: "image/*",
    helper: "Upload multiple post-reduction X-ray images.",
  },
  FOLLOWUP_XRAY: {
    label: "New / Follow-up X-Ray",
    accept: "image/*,video/*",
    helper: "Upload multiple follow-up X-ray images or videos.",
  },
  CT_VIDEO: {
    label: "CT Scan Performed / Evaluated",
    accept: "video/*,image/*,application/pdf",
    helper: "Upload multiple CT scan videos (and optional images/reports).",
  },
  ECG: {
    label: "ECG Images",
    accept: "image/*,application/pdf",
    helper: "Upload multiple ECG strips/images.",
  },
  ECHO: {
    label: "Echocardiography Images",
    accept: "image/*,application/pdf",
    helper: "Mandatory if Age > 60 years. Upload multiple Echo images/reports.",
  },
  FUNDING: {
    label: "Funding Documents",
    accept: "image/*,application/pdf",
    helper: "Upload the funding approval, insurance letter or payment receipt.",
  },
};

export const VIROLOGY_OPTIONS = ["HBV", "HCV", "HIV", "Others"] as const;

export const FUNDING_OPTIONS: {
  value: FundingStatus;
  label: string;
  arabic: string;
}[] = [
  { value: "NAFAKET_EL_DAWLA", label: "Nafaket El-Dawla", arabic: "نفقة الدولة" },
  { value: "INSURANCE_VOUCHER", label: "Insurance Voucher", arabic: "خطاب التأمين" },
  { value: "PRIVATE_PAID", label: "Private / Self-Pay (Paid)", arabic: "خالص" },
  { value: "PRIVATE_PENDING", label: "Private / Pending Payment", arabic: "لسة" },
];

export const FUNDING_LABELS: Record<FundingStatus, string> = {
  NAFAKET_EL_DAWLA: "Nafaket El-Dawla (نفقة الدولة)",
  INSURANCE_VOUCHER: "Insurance Voucher (خطاب التأمين)",
  PRIVATE_PAID: "Private / Self-Pay (Paid)",
  PRIVATE_PENDING: "Private / Pending Payment (لسة)",
};

export const DOCTOR_CASE_ROLE_OPTIONS: {
  value: DoctorCaseRole;
  label: string;
}[] = [
  { value: "MAIN_SURGEON", label: "Main Surgeon (Operator)" },
  { value: "FIRST_ASSISTANT", label: "First Assistant" },
  { value: "SECOND_ASSISTANT", label: "Second Assistant" },
  { value: "RESIDENT", label: "Resident / On-Call" },
  { value: "CONSULTANT", label: "Consultant / Supervisor" },
  { value: "OTHER", label: "Other" },
];

export const DOCTOR_CASE_ROLE_LABELS: Record<DoctorCaseRole, string> = {
  MAIN_SURGEON: "Main Surgeon",
  FIRST_ASSISTANT: "First Assistant",
  SECOND_ASSISTANT: "Second Assistant",
  RESIDENT: "Resident / On-Call",
  CONSULTANT: "Consultant / Supervisor",
  OTHER: "Other",
};

export function formatDoctorCaseRole(
  role?: DoctorCaseRole | "" | null,
  other?: string | null
): string | null {
  if (!role) return null;
  if (role === "OTHER") {
    return other?.trim() || "Other";
  }
  return DOCTOR_CASE_ROLE_LABELS[role] ?? null;
}

export const DOCTOR_TITLE_OPTIONS = [
  "Professor",
  "Consultant",
  "Specialist",
  "Fellow",
  "Senior Resident",
  "Resident",
  "House Officer",
] as const;

export const ORTHOPEDIC_SUBSPECIALTY_OPTIONS = [
  "General Orthopedics",
  "Orthopedic Trauma",
  "Arthroplasty & Joint Reconstruction",
  "Spine Surgery",
  "Sports Medicine & Arthroscopy",
  "Hand & Upper Limb",
  "Foot & Ankle",
  "Pediatric Orthopedics",
  "Limb Reconstruction & Deformity",
  "Orthopedic Oncology",
] as const;

export const AVATAR_COLOR_OPTIONS = [
  { id: "navy", label: "Medical Navy", bg: "bg-[#16325c]", hex: "#16325c" },
  { id: "sky", label: "Clinical Sky", bg: "bg-sky-600", hex: "#0284c7" },
  { id: "teal", label: "Surgical Teal", bg: "bg-teal-600", hex: "#0d9488" },
  { id: "emerald", label: "Emerald", bg: "bg-emerald-600", hex: "#059669" },
  { id: "indigo", label: "Indigo", bg: "bg-indigo-600", hex: "#4f46e5" },
  { id: "violet", label: "Violet", bg: "bg-violet-600", hex: "#7c3aed" },
  { id: "amber", label: "Amber", bg: "bg-amber-600", hex: "#d97706" },
  { id: "rose", label: "Rose", bg: "bg-rose-600", hex: "#e11d48" },
] as const;

export function getAvatarColorHex(colorId?: string | null): string {
  const match = AVATAR_COLOR_OPTIONS.find((c) => c.id === colorId);
  return match?.hex ?? "#0284c7";
}

export function getUserInitials(fullName?: string | null, username?: string | null): string {
  const source = (fullName || username || "?").trim();
  const cleaned = source.replace(/^(dr\.?|prof\.?)\s+/i, "").trim() || source;
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export const CASE_STATUS_OPTIONS: {
  value: CaseStatus;
  label: string;
  badgeClass: string;
}[] = [
  {
    value: "PRE_OP",
    label: "Pre-Op Prep",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
  {
    value: "READY_FOR_OR",
    label: "Scheduled / Ready for OR",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
  {
    value: "OPERATED",
    label: "Operated",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  {
    value: "DISCHARGED",
    label: "Discharged",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  {
    value: "CANCELLED",
    label: "Cancelled / Postponed",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
  },
];

export const CASE_STATUS_META: Record<
  CaseStatus,
  { label: string; badgeClass: string }
> = CASE_STATUS_OPTIONS.reduce(
  (acc, item) => {
    acc[item.value] = { label: item.label, badgeClass: item.badgeClass };
    return acc;
  },
  {} as Record<CaseStatus, { label: string; badgeClass: string }>
);
