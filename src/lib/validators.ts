import { z } from "zod";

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
  ecgStatus: z.enum(["NOT_DONE", "NORMAL", "ABNORMAL"]).optional().default("NOT_DONE"),
  echoPerformed: z.boolean().optional().default(false),

  anestheticClearance: z.enum(["APPROVED", "PENDING_NOT_FIT"]).optional().nullable(),
  fundingStatus: z
    .enum([
      "NAFAKET_EL_DAWLA",
      "INSURANCE_VOUCHER",
      "PRIVATE_PAID",
      "PRIVATE_PENDING",
    ])
    .optional()
    .nullable(),

  caseSummary: z.string().trim().max(5000).optional().nullable(),
});
