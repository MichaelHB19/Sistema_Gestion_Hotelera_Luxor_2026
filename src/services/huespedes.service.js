import { bad, conflict, notFound } from '../errors.js';
import { DIA, req } from './helpers.js';

export function createHuespedesService(db, { get, all, log }) {
  return {
    listar: ({ documento } = {}) => documento
      ? all('SELECT * FROM huespedes WHERE documento LIKE ? ORDER BY nombres LIMIT 10', `${documento}%`)
      : all('SELECT * FROM huespedes ORDER BY nombres'),
    crear(d, u) {
      req(d, 'nombres', 'documento');
      if (get('SELECT 1 FROM huespedes WHERE documento=?', d.documento)) {
        throw conflict('Ya existe un huésped con ese documento');
      }
      const r = db.prepare('INSERT INTO huespedes (nombres,documento,procedencia,contacto) VALUES (?,?,?,?)')
        .run(d.nombres, d.documento, d.procedencia ?? null, d.contacto ?? null);
      log(u.usuario, 'huesped.crear', d.documento);
      return get('SELECT * FROM huespedes WHERE id=?', r.lastInsertRowid);
    },
    editar(id, d, u) {
      const h = get('SELECT * FROM huespedes WHERE id=?', id);
      if (!h) throw notFound('Huésped no encontrado');
      if (!d || typeof d !== 'object' || Array.isArray(d)) throw bad('Datos del huésped inválidos');
      const n = { ...h, ...d };
      if (Object.hasOwn(d, 'nombres')) {
        const nombres = typeof d.nombres === 'string' ? d.nombres.trim() : '';
        if (!/^\p{L}[\p{L}\p{M} ]*$/u.test(nombres)) {
          throw bad('Los nombres deben contener solo letras y espacios');
        }
        n.nombres = nombres;
      }
      db.prepare('UPDATE huespedes SET nombres=?,procedencia=?,contacto=? WHERE id=?')
        .run(n.nombres, n.procedencia, n.contacto, id);
      log(u.usuario, 'huesped.editar', String(id));
      return get('SELECT * FROM huespedes WHERE id=?', id);
    },
    historial(id) { // Historial conservado 3 años (entrevista 2)
      const limite = new Date(Date.now() - 3 * 365 * DIA).toISOString().slice(0, 10);
      return all(
        'SELECT r.*, h.numero FROM reservas r JOIN habitaciones h ON h.id=r.habitacion_id WHERE r.huesped_id=? AND r.entrada>=? ORDER BY r.entrada DESC',
        id,
        limite,
      );
    },
  };
}
