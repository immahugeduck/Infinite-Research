import { neon } from '@neondatabase/serverless';

// Typed wrapper so callers always get Record<string,unknown>[]
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
type SqlFn = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Row[]>;

let _sql: SqlFn | null = null;

export function getDb(): SqlFn {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      'DATABASE_URL is not set. Add your Neon connection string to environment variables.'
    );
  }
  if (!_sql) {
    const raw = neon(process.env.DATABASE_URL);
    // Cast once so every query returns Row[]
    _sql = raw as unknown as SqlFn;
  }
  return _sql;
}

// Idempotent schema bootstrap — runs once per cold start
let _initialized = false;

export async function ensureSchema(): Promise<void> {
  if (_initialized) return;
  const sql = getDb();

  await sql`
    CREATE TABLE IF NOT EXISTS files (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      type       TEXT NOT NULL,
      content    TEXT NOT NULL,
      size       INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )`;

  await sql`
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      file_ids   TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    )`;

  await sql`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id         TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      role       TEXT NOT NULL,
      content    TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`;

  await sql`
    CREATE TABLE IF NOT EXISTS notes (
      id              TEXT PRIMARY KEY,
      title           TEXT NOT NULL DEFAULT 'Note',
      content         TEXT NOT NULL DEFAULT '',
      color           TEXT NOT NULL DEFAULT 'blue',
      pos_x           FLOAT NOT NULL DEFAULT 100,
      pos_y           FLOAT NOT NULL DEFAULT 100,
      width           FLOAT NOT NULL DEFAULT 300,
      height          FLOAT NOT NULL DEFAULT 220,
      source_file_ids TEXT NOT NULL DEFAULT '[]',
      source_text     TEXT,
      created_at      TEXT NOT NULL,
      updated_at      TEXT NOT NULL
    )`;

  _initialized = true;
}
