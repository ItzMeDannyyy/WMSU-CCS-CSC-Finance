import { pool } from "./client.js";

interface NameRow {
  name: string;
}

const REQUIRED_SEQUENCES = ["payment_control_seq"] as const;
const REQUIRED_INDEXES = [
  "idx_students_lower_full_name",
  "ux_fee_categories_name_period",
  "ux_payments_active_student_fee",
  "idx_officer_sessions_officer_id",
  "idx_officer_fee_assignments_fee_category_id",
  "idx_audit_logs_created_at_desc",
  "ux_officers_student_id",
  "ux_officers_school_email",
] as const;
const REQUIRED_CONSTRAINTS = [
  "officers_role_check",
  "officers_student_id_format_check",
  "officers_school_email_format_check",
  "fee_categories_amount_positive_check",
  "payments_amount_positive_check",
  "payments_status_check",
  "payments_void_integrity_check",
] as const;

async function verifySchema(): Promise<void> {
  const sequencesRes = await pool.query<NameRow>(
    "SELECT sequencename AS name FROM pg_sequences WHERE schemaname = 'public'"
  );
  const indexesRes = await pool.query<NameRow>(
    "SELECT indexname AS name FROM pg_indexes WHERE schemaname = 'public'"
  );
  const constraintsRes = await pool.query<NameRow>(
    `SELECT c.conname AS name
     FROM pg_constraint c
     JOIN pg_namespace n ON n.oid = c.connamespace
     WHERE n.nspname = 'public'`
  );

  const sequences = new Set(sequencesRes.rows.map((row) => row.name));
  const indexes = new Set(indexesRes.rows.map((row) => row.name));
  const constraints = new Set(constraintsRes.rows.map((row) => row.name));

  let missingCount = 0;

  for (const seq of REQUIRED_SEQUENCES) {
    const ok = sequences.has(seq);
    console.log(`[sequence]   ${seq}: ${ok ? "OK" : "MISSING"}`);
    if (!ok) missingCount += 1;
  }

  for (const idx of REQUIRED_INDEXES) {
    const ok = indexes.has(idx);
    console.log(`[index]      ${idx}: ${ok ? "OK" : "MISSING"}`);
    if (!ok) missingCount += 1;
  }

  for (const con of REQUIRED_CONSTRAINTS) {
    const ok = constraints.has(con);
    console.log(`[constraint] ${con}: ${ok ? "OK" : "MISSING"}`);
    if (!ok) missingCount += 1;
  }

  const enumRes = await pool.query<{ enumlabel: string }>(
    `SELECT e.enumlabel
     FROM pg_type t
     JOIN pg_enum e ON e.enumtypid = t.oid
     JOIN pg_namespace n ON n.oid = t.typnamespace
     WHERE n.nspname = 'public' AND t.typname = 'academic_period'
     ORDER BY e.enumsortorder`
  );
  const actualLabels = enumRes.rows.map((row) => row.enumlabel);
  const expectedLabels = ["1st Sem", "2nd Sem"];
  const enumOk =
    actualLabels.length === expectedLabels.length &&
    actualLabels.every((label, i) => label === expectedLabels[i]);
  console.log(
    `[enum]       academic_period: ${enumOk ? "OK" : `INVALID (${JSON.stringify(actualLabels)})`}`
  );
  if (!enumOk) missingCount += 1;

  if (missingCount > 0) {
    console.error(`Schema verification failed: ${missingCount} required object(s) missing.`);
    process.exitCode = 1;
  } else {
    console.log("Schema verification passed: all required PostgreSQL objects exist.");
  }
}

verifySchema()
  .catch((err: unknown) => {
    console.error("Schema verification error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
