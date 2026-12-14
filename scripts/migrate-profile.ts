import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { neon } from "@neondatabase/serverless";

async function run() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing");
  const sql = neon(url);

  await sql`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS title text,
      ADD COLUMN IF NOT EXISTS subspecialty text,
      ADD COLUMN IF NOT EXISTS email text,
      ADD COLUMN IF NOT EXISTS phone text,
      ADD COLUMN IF NOT EXISTS bio text,
      ADD COLUMN IF NOT EXISTS default_doctor_role text,
      ADD COLUMN IF NOT EXISTS avatar_color text,
      ADD COLUMN IF NOT EXISTS avatar_url text
  `;

  await sql`
    ALTER TABLE sessions
      ADD COLUMN IF NOT EXISTS user_agent text,
      ADD COLUMN IF NOT EXISTS ip_address text,
      ADD COLUMN IF NOT EXISTS last_used_at timestamptz NOT NULL DEFAULT now()
  `;

  console.log("Profile & session columns applied successfully.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
