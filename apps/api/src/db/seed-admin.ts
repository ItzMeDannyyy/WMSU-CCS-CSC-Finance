import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, pool } from "./client.js";
import { officers } from "./schema.js";

const PLACEHOLDER_ADMIN_PASSWORD = "replace-with-strong-password-12-plus";
const BCRYPT_COST = 12;

const seedEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  INITIAL_ADMIN_USERNAME: z
    .string()
    .trim()
    .min(3, "INITIAL_ADMIN_USERNAME must be at least 3 characters")
    .max(64, "INITIAL_ADMIN_USERNAME must be at most 64 characters")
    .transform((value) => value.toLowerCase()),
  INITIAL_ADMIN_FULL_NAME: z
    .string()
    .trim()
    .min(2, "INITIAL_ADMIN_FULL_NAME must be at least 2 characters")
    .max(120, "INITIAL_ADMIN_FULL_NAME must be at most 120 characters"),
  INITIAL_ADMIN_PASSWORD: z
    .string()
    .min(8, "INITIAL_ADMIN_PASSWORD must be at least 8 characters")
    .max(128, "INITIAL_ADMIN_PASSWORD must be at most 128 characters"),
});

async function seedInitialAdmin(): Promise<void> {
  const parsed = seedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid seed configuration:", parsed.error.flatten().fieldErrors);
    process.exitCode = 1;
    return;
  }

  const { NODE_ENV, INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_FULL_NAME, INITIAL_ADMIN_PASSWORD } =
    parsed.data;

  if (NODE_ENV === "production" && INITIAL_ADMIN_PASSWORD === PLACEHOLDER_ADMIN_PASSWORD) {
    console.error(
      "Refusing to seed in production using the placeholder INITIAL_ADMIN_PASSWORD. Set a strong password first."
    );
    process.exitCode = 1;
    return;
  }

  const existing = await db
    .select({ id: officers.id, username: officers.username })
    .from(officers)
    .where(eq(officers.username, INITIAL_ADMIN_USERNAME))
    .limit(1);

  if (existing.length > 0) {
    console.log(`Initial admin '${INITIAL_ADMIN_USERNAME}' already exists — skipping seed.`);
    return;
  }

  const passwordHash = await bcrypt.hash(INITIAL_ADMIN_PASSWORD, BCRYPT_COST);

  await db.insert(officers).values({
    username: INITIAL_ADMIN_USERNAME,
    fullName: INITIAL_ADMIN_FULL_NAME,
    passwordHash,
    role: "FINANCE_ADMIN",
    isActive: true,
  });

  console.log(`Seeded initial FINANCE_ADMIN officer '${INITIAL_ADMIN_USERNAME}'.`);
}

seedInitialAdmin()
  .catch((err: unknown) => {
    console.error("Admin seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
