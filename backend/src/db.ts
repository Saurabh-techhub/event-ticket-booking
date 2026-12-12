import type { DatabaseSync } from 'node:sqlite';

// Node ka built-in SQLite (koi extra install nahi chahiye)
const { DatabaseSync: Sqlite } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');

export type Db = DatabaseSync;

/** Database kholta hai aur zaroori tables banata hai. */
export function createDb(path = 'app.db'): Db {
  const db = new Sqlite(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user'
    )
  `);
  return db;
}