import type {
  AttachmentCategory,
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
