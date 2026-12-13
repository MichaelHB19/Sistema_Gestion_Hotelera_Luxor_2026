import sea from 'node:sea';
import { dirname, join } from 'node:path';
import { createConnection, hashPassword, tx } from './db/connection.js';
import { initSchema } from './db/schema.js';
import { seed } from './db/seed.js';
import { respaldar, programarRespaldo } from './db/backup.js';

const baseDir = () => (sea.isSea() ? dirname(process.execPath) : process.cwd());

export function openDb(file = process.env.DB_FILE || join(baseDir(), 'hotel.db')) {
  const db = createConnection(file);
  initSchema(db);
  return db;
}

export { hashPassword, tx, seed, respaldar, programarRespaldo };