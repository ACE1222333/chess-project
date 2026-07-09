import "dotenv/config";
import dns from "node:dns";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import mysql from "mysql2/promise";

// Prefer IPv4 when a hostname resolves to both (common on container platforms
// like Railway's private network). Without this, Node's dual-stack "happy
// eyeballs" lookup can fail with a blank AggregateError instead of connecting.
dns.setDefaultResultOrder("ipv4first");

/**
 * Simple migration runner: executes db/schema.sql against MySQL.
 *
 * It connects WITHOUT selecting a database (the schema file creates it),
 * and enables multipleStatements so the whole file runs in one go.
 * Everything uses "IF NOT EXISTS", so this is safe to run repeatedly.
 */
async function migrate() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const schemaPath = path.join(__dirname, "schema.sql");
  const sql = await readFile(schemaPath, "utf8");

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    multipleStatements: true,
  });

  console.log("[migrate] Running schema.sql …");
  await connection.query(sql);

  // Idempotent column adds for databases created before these columns existed
  // (MySQL has no ADD COLUMN IF NOT EXISTS, so check information_schema first).
  const dbName = process.env.DB_NAME || "chess_platform";
  await addColumnIfMissing(connection, dbName, "users", "bio", "VARCHAR(280) NULL AFTER rating");

  await connection.end();
  console.log("[migrate] Done. Tables are ready.");
}

async function addColumnIfMissing(connection, dbName, table, column, definition) {
  const [rows] = await connection.query(
    `SELECT COUNT(*) AS c FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [dbName, table, column]
  );
  if (rows[0].c === 0) {
    await connection.query(`ALTER TABLE \`${dbName}\`.\`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`[migrate] Added column ${table}.${column}`);
  }
}

migrate().catch((err) => {
  console.error("[migrate] Failed:", err?.message || err);
  // AggregateError (common for dual-stack DNS/connection failures) has a blank
  // top-level .message — the real reasons are in .errors[].
  if (Array.isArray(err?.errors)) {
    for (const e of err.errors) console.error("  →", e?.message || e);
  }
  if (err?.stack) console.error(err.stack);
  process.exit(1);
});
