import { hashPassword } from './connection.js';

export function seed(db) {
  if (db.prepare('SELECT COUNT(*) c FROM usuarios').get().c) return;
  const u = db.prepare('INSERT INTO usuarios (nombre,usuario,hash,rol) VALUES (?,?,?,?)');
  // Contraseñas de DEMO. Cambiarlas antes de cualquier uso real.
  u.run('Administrador', 'admin', hashPassword('admin123'), 'administrador');
  u.run('Recepción', 'recepcion', hashPassword('recepcion123'), 'recepcionista');

  const h = db.prepare('INSERT INTO habitaciones (numero,tipo,precio) VALUES (?,?,?)');
  [
    ['101', 'matrimonial', 60],
    ['102', 'matrimonial', 60],
    ['201', 'doble', 90],
    ['202', 'doble', 90],
    ['301', 'triple', 120],
    ['302', 'familiar', 140],
  ].forEach(r => h.run(...r));
}