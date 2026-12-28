import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import type { LabResults } from "@/lib/labs";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  username: text("username").notNull().unique(),
  fullName: text("full_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  isSuperAdmin: boolean("is_super_admin").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  title: text("title"),
  subspecialty: text("subspecialty"),
  email: text("email"),
  phone: text("phone"),
  bio: text("bio"),
  defaultDoctorRole: text("default_doctor_role").$type<DoctorCaseRole>(),
  avatarColor: text("avatar_color"),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)]
);

export const hospitals = pgTable("hospitals", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").unique(),
  name: text("name").notNull(),
  code: text("code"),
  location: text("location"),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type HospitalRole = "SUPERVISOR" | "DOCTOR";

export const hospitalMemberships = pgTable(
  "hospital_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    hospitalId: uuid("hospital_id")
      .notNull()
      .references(() => hospitals.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").$type<HospitalRole>().notNull(),
    assignedBy: uuid("assigned_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("hospital_memberships_hospital_user_uidx").on(
      table.hospitalId,
      table.userId
    ),
    index("hospital_memberships_user_id_idx").on(table.userId),
  ]
);

export type LimbDominance = "RIGHT" | "LEFT";
export type DiabetesStatus = "NON_DIABETIC" | "DIABETIC";
export type EcgStatus = "NOT_DONE" | "NORMAL" | "ABNORMAL";
export type AnestheticClearance = "APPROVED" | "PENDING_NOT_FIT";
export type FundingStatus =
  | "NAFAKET_EL_DAWLA"
  | "INSURANCE_VOUCHER"
  | "PRIVATE_PAID"
  | "PRIVATE_PENDING";
export type DoctorCaseRole =
  | "MAIN_SURGEON"
  | "FIRST_ASSISTANT"
  | "SECOND_ASSISTANT"
  | "RESIDENT"
  | "CONSULTANT"
  | "OTHER";
export type CaseStatus =
  | "PRE_OP"
  | "READY_FOR_OR"
  | "OPERATED"
  | "DISCHARGED"
  | "CANCELLED";

export const patients = pgTable(
  "patients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").unique(),
    hospitalId: uuid("hospital_id")
      .notNull()
      .references(() => hospitals.id, { onDelete: "cascade" }),

    // 1. Patient Identification & Clinical Demographics
    patientName: text("patient_name").notNull(),
    age: integer("age"),
    phoneNo: text("phone_no"),
    limbDominance: text("limb_dominance").$type<LimbDominance>(),
    dateOfAdmission: text("date_of_admission"),
    mrnId: text("mrn_id"),
    doctorRole: text("doctor_role").$type<DoctorCaseRole>(),
    doctorRoleOther: text("doctor_role_other"),

    // 2. Fracture Details & Clinical History
    fractureDescription: text("fracture_description"),
    dateOfFracture: text("date_of_fracture"),
    relevantMedicalHistory: text("relevant_medical_history"),
    pastSurgicalHistory: text("past_surgical_history"),

    // 3. Trauma Triage & Comorbidity Screen
    rtaFastScanPerformed: boolean("rta_fast_scan_performed").notNull().default(false),
    rtaSurgicallyFree: boolean("rta_surgically_free").notNull().default(false),
    diabetesStatus: text("diabetes_status").$type<DiabetesStatus>(),
    hba1c: text("hba1c"),

    // 4. Preoperative Investigations & Imaging Flags
    preReductionXrayReviewed: boolean("pre_reduction_xray_reviewed")
      .notNull()
      .default(false),
    postReductionXrayReviewed: boolean("post_reduction_xray_reviewed")
      .notNull()
      .default(false),
    followupXrayReviewed: boolean("followup_xray_reviewed").notNull().default(false),
    ctScanEvaluated: boolean("ct_scan_evaluated").notNull().default(false),
    virologyChecked: boolean("virology_checked").notNull().default(false),
    virologyOptions: jsonb("virology_options").$type<string[]>().notNull().default([]),
    virologyOther: text("virology_other"),
    labResults: jsonb("lab_results").$type<Partial<LabResults>>().notNull().default({}),
    ecgStatus: text("ecg_status").$type<EcgStatus>().notNull().default("NOT_DONE"),
    echoPerformed: boolean("echo_performed").notNull().default(false),

    // 5. Anesthesia Fitness & Administrative Logistics
    anestheticClearance: text("anesthetic_clearance").$type<AnestheticClearance>(),
    anesthetistName: text("anesthetist_name"),
    fundingStatus: text("funding_status").$type<FundingStatus>(),
    caseStatus: text("case_status").$type<CaseStatus>().notNull().default("PRE_OP"),
    scheduledSurgeryDate: text("scheduled_surgery_date"),

    // 7. Case Summary
    caseSummary: text("case_summary"),

    // Audit & soft delete
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedBy: uuid("deleted_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("patients_hospital_id_idx").on(table.hospitalId),
    index("patients_deleted_at_idx").on(table.deletedAt),
    index("patients_hospital_active_updated_idx").on(
      table.hospitalId,
      table.deletedAt,
      table.updatedAt
    ),
  ]
);

export type AttachmentCategory =
  | "LAB"
  | "PRE_XRAY"
  | "POST_XRAY"
  | "FOLLOWUP_XRAY"
  | "CT_VIDEO"
  | "ECG"
  | "ECHO"
  | "FUNDING";

export type StorageProvider = "b2" | "cloudinary" | "neon" | "google_drive" | "local";

export const patientAttachments = pgTable(
  "patient_attachments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    hospitalId: uuid("hospital_id")
      .notNull()
      .references(() => hospitals.id, { onDelete: "cascade" }),
    category: text("category").$type<AttachmentCategory>().notNull(),
    storageProvider: text("storage_provider")
      .$type<StorageProvider>()
      .notNull()
      .default("b2"),
    fileKey: text("file_key").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("patient_attachments_patient_id_idx").on(table.patientId),
    index("patient_attachments_hospital_id_idx").on(table.hospitalId),
  ]
);

export const userGoogleDriveAccounts = pgTable(
  "user_google_drive_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    googleEmail: text("google_email").notNull(),
    encryptedAccessToken: text("encrypted_access_token").notNull(),
    encryptedRefreshToken: text("encrypted_refresh_token").notNull(),
    tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }).notNull(),
    rootFolderId: text("root_folder_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("user_google_drive_accounts_user_id_idx").on(table.userId)]
);

export const patientNotes = pgTable(
  "patient_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    hospitalId: uuid("hospital_id")
      .notNull()
      .references(() => hospitals.id, { onDelete: "cascade" }),
    authorUserId: uuid("author_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("patient_notes_patient_id_idx").on(table.patientId),
    index("patient_notes_hospital_id_idx").on(table.hospitalId),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    hospitalId: uuid("hospital_id"),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    action: text("action").notNull(),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("audit_logs_created_at_idx").on(table.createdAt)]
);

/**
 * One row per generated PDF, so anyone holding it can check that it came from
 * the platform. Like audit_logs, it keeps no foreign keys: the proof has to
 * outlive the records it refers to.
 */
export const issuedDocuments = pgTable("issued_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  sha256: text("sha256").notNull(),
  hospitalId: uuid("hospital_id").notNull(),
  hospitalName: text("hospital_name").notNull(),
  patientId: uuid("patient_id").notNull(),
  patientNameMasked: text("patient_name_masked").notNull(),
  issuedBy: uuid("issued_by").notNull(),
  issuedByName: text("issued_by_name").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
});
