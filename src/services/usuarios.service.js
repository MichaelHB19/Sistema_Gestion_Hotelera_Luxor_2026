import { hashPassword } from '../db.js';
import { bad, conflict, notFound } from '../errors.js';
import { req } from './helpers.js';

export function createUsuariosService(db, { get, all, log }, sesiones) {
  return {
    listar: () => all('SELECT id,nombre,usuario,rol,cargo FROM usuarios'),
    crear(d, u) {
      req(d, 'nombre', 'usuario', 'password', 'rol');
      if (String(d.password).length < 8) throw bad('La contraseña debe tener al menos 8 caracteres');
      if (!['administrador', 'recepcionista'].includes(d.rol)) throw bad('Rol inválido');
      if (get('SELECT 1 FROM usuarios WHERE usuario=?', d.usuario)) throw conflict('Usuario ya existe');
      const cargo = String(d.cargo ?? '').trim() || (d.rol === 'administrador' ? 'Administrador' : 'Recepcionista');
      db.prepare('INSERT INTO usuarios (nombre,usuario,hash,rol,cargo) VALUES (?,?,?,?,?)')
        .run(d.nombre, d.usuario, hashPassword(d.password), d.rol, cargo);
      log(u.usuario, 'usuario.crear', `${d.usuario} (${cargo})`);
      return get('SELECT id,nombre,usuario,rol,cargo FROM usuarios WHERE usuario=?', d.usuario);
    },
    rol(id, rol, u) {
      if (!['administrador', 'recepcionista'].includes(rol)) throw bad('Rol inválido');
      if (id === u.id) throw conflict('No puede cambiar su propio rol');
      if (!db.prepare('UPDATE usuarios SET rol=? WHERE id=?').run(rol, id).changes) {
        throw notFound('Usuario no encontrado');
      }
      for (const [t, s] of sesiones) if (s.id === id) sesiones.delete(t);
      log(u.usuario, 'usuario.rol', `${id}->${rol}`);
    },
    eliminar(id, u) {
      if (id === u.id) throw conflict('No puede eliminarse a sí mismo');
      if (!db.prepare('DELETE FROM usuarios WHERE id=?').run(id).changes) {
        throw notFound('Usuario no encontrado');
      }
      for (const [t, s] of sesiones) if (s.id === id) sesiones.delete(t);
      log(u.usuario, 'usuario.eliminar', String(id));
    },
    bitacora: () => all('SELECT * FROM bitacora ORDER BY id DESC LIMIT 200'),
  };
}