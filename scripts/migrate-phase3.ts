import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { neon } from "@neondatabase/serverless";

async function run() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing");
  const sql = neon(url);

  await sql`
    ALTER TABLE patients
      ADD COLUMN IF NOT EXISTS case_status text NOT NULL DEFAULT 'PRE_OP',
      ADD COLUMN IF NOT EXISTS scheduled_surgery_date text
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS patient_notes (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      hospital_id uuid NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      author_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      content text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS patient_notes_patient_id_idx
      ON patient_notes(patient_id)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS patient_notes_hospital_id_idx
      ON patient_notes(hospital_id)
  `;

  console.log("Phase 3 schema migration applied successfully.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
