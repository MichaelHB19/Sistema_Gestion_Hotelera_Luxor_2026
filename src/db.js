import { createConnection, hashPassword, tx } from './db/connection.js';
import { initSchema } from './db/schema.js';
import { seed } from './db/seed.js';
import { respaldar, programarRespaldo } from './db/backup.js';

export function openDb(file = process.env.DB_FILE || 'luxor.db') {
  const db = createConnection(file);
  initSchema(db);
  return db;
}

export { hashPassword, tx, seed, respaldar, programarRespaldo };