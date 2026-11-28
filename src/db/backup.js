import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

// RNF-0004: respaldo automático cada 24 h (copia consistente con VACUUM INTO).
export function respaldar(db, dir = process.env.BACKUP_DIR || 'respaldos') {
  mkdirSync(dir, { recursive: true });
  const f = join(dir, `luxor-${new Date().toISOString().slice(0, 10)}.db`);
  rmSync(f, { force: true });
  db.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`);
  return f;
}

export function programarRespaldo(db) { // todos los días a las 00:00
  const sig = new Date();
  sig.setHours(24, 0, 0, 0);
  const t = setTimeout(() => {
    respaldar(db);
    programarRespaldo(db);
  }, sig - Date.now());
  t.unref();
}