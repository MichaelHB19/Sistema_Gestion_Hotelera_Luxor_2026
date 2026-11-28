import { scryptSync, timingSafeEqual, randomBytes } from 'node:crypto';
import { AppError } from '../errors.js';
import { req } from './helpers.js';

export function createAuthService({ get, log }) {
  const sesiones = new Map();

  return {
    sesiones,
    login({ usuario, password }) {
      req({ usuario, password }, 'usuario', 'password');
      const u = get('SELECT * FROM usuarios WHERE usuario=?', usuario);
      const ok = u && (() => {
        const [salt, h] = u.hash.split(':');
        const a = Buffer.from(h, 'hex');
        const b = scryptSync(password, salt, 32);
        return a.length === b.length && timingSafeEqual(a, b);
      })();
      if (!ok) throw new AppError(401, 'Credenciales inválidas');
      const token = randomBytes(24).toString('hex');
      sesiones.set(token, { id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol });
      log(u.usuario, 'login', '');
      return { token, nombre: u.nombre, rol: u.rol };
    },
    logout: token => sesiones.delete(token),
    sesion: token => sesiones.get(token),
  };
}