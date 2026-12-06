import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export { LEVELS } from "./types";
export type { Level } from "./types";

const dbPath = process.env.DB_PATH ?? path.join(process.cwd(), "data", "vocab.db");

declare global {
  // eslint-disable-next-line no-var
  var __svDb: Database.Database | undefined;
}

function open(): Database.Database {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const conn = new Database(dbPath);
  conn.pragma("journal_mode = WAL");
  conn.pragma("foreign_keys = ON");
  conn.exec(fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8"));
  return conn;
}

export const db: Database.Database = globalThis.__svDb ?? (globalThis.__svDb = open());
export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "data", "uploads");
