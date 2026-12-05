import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import { eq } from "drizzle-orm";
import { getDb } from "./index";
import { users } from "./schema";
import { hashPassword } from "../lib/password";

export const SUPER_ADMIN_USERNAME = (
  process.env.SUPER_ADMIN_USERNAME || "nemrsurgeries"
)
  .trim()
  .toLowerCase();

async function seed() {
  const db = getDb();
  const initialPassword =
    process.env.SUPER_ADMIN_PASSWORD || "ChangeMeStrongPassword123!";
  const fullName = process.env.SUPER_ADMIN_NAME || "Nemr Surgeries Admin";

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.username, SUPER_ADMIN_USERNAME))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(users)
      .set({
        isSuperAdmin: true,
        isActive: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing[0].id));
    console.log(
      `Super Admin already exists and is active: ${SUPER_ADMIN_USERNAME}`
    );
    return;
  }

  await db.insert(users).values({
    username: SUPER_ADMIN_USERNAME,
    fullName,
    passwordHash: hashPassword(initialPassword),
    isSuperAdmin: true,
    isActive: true,
  });

  console.log(`Seeded Super Admin: ${SUPER_ADMIN_USERNAME}`);
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Failed to seed Super Admin:", err);
    process.exit(1);
  });
