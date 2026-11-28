import { bad, conflict, notFound } from '../errors.js';
import { esFecha, salidaEf, req } from './helpers.js';

export function createHabitacionesService(db, { get, all, log }) {
  return {
    listar: ({ estado } = {}) => estado
      ? all('SELECT * FROM habitaciones WHERE estado=? ORDER BY numero', estado)
      : all('SELECT * FROM habitaciones ORDER BY numero'),
    libres({ entrada, salida }) {
      if (!esFecha(entrada) || !esFecha(salida)) throw bad('Fechas inválidas (AAAA-MM-DD)');
      return all(
        `SELECT * FROM habitaciones h WHERE estado<>'Mantenimiento' AND NOT EXISTS (
          SELECT 1 FROM reservas r WHERE r.habitacion_id=h.id AND r.estado IN ('Pendiente','Confirmada')
          AND r.entrada<? AND ?<(CASE WHEN r.salida>r.entrada THEN r.salida ELSE date(r.entrada,'+1 day') END))`,
        salidaEf(entrada, salida),
        entrada,
      );
    },
    crear(d, u) {
      req(d, 'numero', 'tipo', 'precio');
      if (get('SELECT 1 FROM habitaciones WHERE numero=?', d.numero)) {
        throw conflict('Número de habitación duplicado');
      }
      try {
        db.prepare('INSERT INTO habitaciones (numero,tipo,precio) VALUES (?,?,?)')
          .run(d.numero, d.tipo, Number(d.precio));
      } catch {
        throw bad('Tipo o precio inválido');
      }
      log(u.usuario, 'habitacion.crear', d.numero);
      return get('SELECT * FROM habitaciones WHERE numero=?', d.numero);
    },
    estado(id, estado, u) {
      const h = get('SELECT * FROM habitaciones WHERE id=?', id);
      if (!h) throw notFound('Habitación no encontrada');
      if (!['Disponible', 'Mantenimiento'].includes(estado)) {
        throw bad('Solo se puede fijar Disponible o Mantenimiento a mano');
      }
      if (h.estado === 'Ocupada') throw conflict('La habitación está ocupada');
      if (estado === 'Mantenimiento' && get("SELECT 1 FROM reservas WHERE habitacion_id=? AND estado IN ('Pendiente','Confirmada') AND salida>date('now')", id)) {
        throw conflict('Tiene reservas activas; cancélelas antes de pasar a Mantenimiento');
      }
      db.prepare('UPDATE habitaciones SET estado=? WHERE id=?').run(estado, id);
      log(u.usuario, 'habitacion.estado', `${h.numero}->${estado}`);
      return get('SELECT * FROM habitaciones WHERE id=?', id);
    },
    editar(id, d, u) {
      const h = get('SELECT * FROM habitaciones WHERE id=?', id);
      if (!h) throw notFound('Habitación no encontrada');
      const n = { ...h, ...d };
      try {
        db.prepare('UPDATE habitaciones SET tipo=?,precio=? WHERE id=?').run(n.tipo, Number(n.precio), id);
      } catch {
        throw bad('Tipo o precio inválido');
      }
      log(u.usuario, 'habitacion.editar', h.numero);
      return get('SELECT * FROM habitaciones WHERE id=?', id);
    },
    eliminar(id, u) {
      if (get('SELECT 1 FROM reservas WHERE habitacion_id=?', id)) throw conflict('Tiene reservas enlazadas');
      db.prepare('DELETE FROM habitaciones WHERE id=?').run(id);
      log(u.usuario, 'habitacion.eliminar', String(id));
    },
  };
}