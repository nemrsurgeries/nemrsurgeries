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
      ADD COLUMN IF NOT EXISTS lab_results jsonb NOT NULL DEFAULT '{}'::jsonb
  `;

  console.log("Lab results column applied successfully.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
