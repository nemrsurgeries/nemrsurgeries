import { z } from "zod";
import { LAB_FIELD_IDS, type LabFieldId } from "@/lib/labs";

const labValue = z.string().trim().max(20).optional();
/** Known lab fields only; anything else in the payload is dropped. */
const labResultsSchema = z.object(
  Object.fromEntries(LAB_FIELD_IDS.map((id) => [id, labValue])) as Record<
    LabFieldId,
    typeof labValue
  >
);

export const patientPayloadSchema = z.object({
  patientName: z.string().trim().min(1, "Patient name is required").max(200),
  age: z.coerce.number().int().min(0).max(150).optional().nullable(),
  phoneNo: z.string().trim().max(50).optional().nullable(),
  limbDominance: z.enum(["RIGHT", "LEFT"]).optional().nullable(),
  dateOfAdmission: z.string().trim().max(40).optional().nullable(),
  mrnId: z.string().trim().max(80).optional().nullable(),
  doctorRole: z
    .enum([
      "MAIN_SURGEON",
      "FIRST_ASSISTANT",
      "SECOND_ASSISTANT",
      "RESIDENT",
      "CONSULTANT",
      "OTHER",
    ])
    .optional()
    .nullable(),
  doctorRoleOther: z.string().trim().max(120).optional().nullable(),

  fractureDescription: z.string().trim().max(2000).optional().nullable(),
  dateOfFracture: z.string().trim().max(40).optional().nullable(),
  relevantMedicalHistory: z.string().trim().max(2000).optional().nullable(),
  pastSurgicalHistory: z.string().trim().max(2000).optional().nullable(),

  rtaFastScanPerformed: z.boolean().optional().default(false),
  rtaSurgicallyFree: z.boolean().optional().default(false),
  diabetesStatus: z.enum(["NON_DIABETIC", "DIABETIC"]).optional().nullable(),
  hba1c: z.string().trim().max(30).optional().nullable(),

  preReductionXrayReviewed: z.boolean().optional().default(false),
  postReductionXrayReviewed: z.boolean().optional().default(false),
  followupXrayReviewed: z.boolean().optional().default(false),
  ctScanEvaluated: z.boolean().optional().default(false),
  virologyChecked: z.boolean().optional().default(false),
  virologyOptions: z.array(z.string().trim().max(50)).optional().default([]),
  virologyOther: z.string().trim().max(200).optional().nullable(),
  labResults: labResultsSchema.optional(),
  ecgStatus: z.enum(["NOT_DONE", "NORMAL", "ABNORMAL"]).optional().default("NOT_DONE"),
  echoPerformed: z.boolean().optional().default(false),

  anestheticClearance: z.enum(["APPROVED", "PENDING_NOT_FIT"]).optional().nullable(),
  anesthetistName: z.string().trim().max(120).optional().nullable(),
  fundingStatus: z
    .enum([
      "NAFAKET_EL_DAWLA",
      "INSURANCE_VOUCHER",
      "PRIVATE_PAID",
      "PRIVATE_PENDING",
    ])
    .optional()
    .nullable(),
  caseStatus: z
    .enum(["PRE_OP", "READY_FOR_OR", "OPERATED", "DISCHARGED", "CANCELLED"])
    .optional()
    .default("PRE_OP"),
  scheduledSurgeryDate: z.string().trim().max(40).optional().nullable(),

  caseSummary: z.string().trim().max(5000).optional().nullable(),
});

export const patientNoteSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Note cannot be empty")
    .max(2000, "Note is too long (max 2000 characters)"),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
  title: z.string().trim().max(80).optional().nullable(),
  subspecialty: z.string().trim().max(120).optional().nullable(),
  email: z
    .string()
    .trim()
    .max(160)
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: "Please enter a valid email address",
    })
    .optional()
    .nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
  defaultDoctorRole: z
    .enum([
      "MAIN_SURGEON",
      "FIRST_ASSISTANT",
      "SECOND_ASSISTANT",
      "RESIDENT",
      "CONSULTANT",
      "OTHER",
    ])
    .optional()
    .nullable(),
  avatarColor: z
    .enum(["navy", "sky", "teal", "emerald", "indigo", "violet", "amber", "rose"])
    .optional()
    .nullable(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128, "Password is too long"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
    signOutOtherDevices: z.boolean().optional().default(true),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New password and confirmation do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
  });
