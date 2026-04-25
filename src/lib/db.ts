import path from 'path';
import fs from 'fs';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'research.db');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let db: any;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getDb(): any {
  if (!db) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    // Using require to avoid bundling issues with native module
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Database = require('better-sqlite3');
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    initDb(db);
  }
  return db;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function initDb(db: any) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      content TEXT NOT NULL,
      size INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_sessions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      file_ids TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT 'Note',
      content TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT 'blue',
      pos_x REAL NOT NULL DEFAULT 100,
      pos_y REAL NOT NULL DEFAULT 100,
      width REAL NOT NULL DEFAULT 300,
      height REAL NOT NULL DEFAULT 220,
      source_file_ids TEXT NOT NULL DEFAULT '[]',
      source_text TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

export default getDb;
