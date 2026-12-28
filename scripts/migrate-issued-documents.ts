import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { neon } from "@neondatabase/serverless";

async function run() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing");
  const sql = neon(url);

  await sql`
    CREATE TABLE IF NOT EXISTS issued_documents (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      code text NOT NULL CONSTRAINT issued_documents_code_unique UNIQUE,
      sha256 text NOT NULL,
      hospital_id uuid NOT NULL,
      hospital_name text NOT NULL,
      patient_id uuid NOT NULL,
      patient_name_masked text NOT NULL,
      issued_by uuid NOT NULL,
      issued_by_name text NOT NULL,
      issued_at timestamptz NOT NULL DEFAULT now()
    )
  `;

  console.log("Issued documents table applied successfully.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
