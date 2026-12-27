import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "./client.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.join(currentDir, "migrations");

async function runMigrations(): Promise<void> {
  console.log(`Running Drizzle migrations from ${migrationsFolder}...`);
  await migrate(db, { migrationsFolder });
  console.log("Migrations applied successfully.");
}

runMigrations()
  .catch((err: unknown) => {
    console.error("Migration failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
