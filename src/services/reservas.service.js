import { tx } from '../db.js';
import { bad, conflict, notFound } from '../errors.js';
import { esFecha, salidaEf, SAL_EF, req, noches } from './helpers.js';

export function createReservasService(db, { get, all, log, conSaldo }) {
  const reservas = {
    listar({ estado } = {}) {
      const filtro = estado ? 'WHERE r.estado=?' : '';
      const orden = estado ? 'r.entrada' : 'r.entrada DESC';
      const filas = all(`SELECT r.*, h.precio AS precio_habitacion,
        COALESCE(p.pagado, 0) AS pagado
        FROM reservas r
        JOIN habitaciones h ON h.id=r.habitacion_id
        LEFT JOIN (SELECT reserva_id, SUM(monto) AS pagado FROM pagos GROUP BY reserva_id) p
          ON p.reserva_id=r.id
        ${filtro} ORDER BY ${orden}`, ...(estado ? [estado] : []));
      return filas.map(({ precio_habitacion, pagado, ...r }) => {
        const total = noches(r.entrada, r.salida) * precio_habitacion;
        return { ...r, total, pagado, saldo: total - pagado };
      });
    },
    obtener(id) {
      const r = get('SELECT * FROM reservas WHERE id=?', id);
      if (!r) throw notFound('Reserva no encontrada');
      return conSaldo(r);
    },
    crear(d, u) {
      req(d, 'huesped_id', 'habitacion_id', 'entrada', 'salida');
      if (!esFecha(d.entrada) || !esFecha(d.salida)) throw bad('Fechas inválidas (AAAA-MM-DD)');
      const tipo = d.tipo_estadia ?? 'noche';
      if (!['noche', 'horas'].includes(tipo)) throw bad('Tipo de estadía inválido');
      if (tipo === 'noche' && d.salida <= d.entrada) throw bad('La salida debe ser posterior a la entrada');
      if (tipo === 'horas' && d.salida !== d.entrada) throw bad('Una estadía por horas es de un solo día');
      const nh = Number(d.num_huespedes ?? 1);
      if (!Number.isInteger(nh) || nh < 1) throw bad('Número de huéspedes inválido');
      const origen = d.origen ?? 'directo';
      if (!['directo', 'booking', 'airbnb'].includes(origen)) throw bad('Origen inválido');

      return tx(db, () => {
        if (!get('SELECT 1 FROM huespedes WHERE id=?', d.huesped_id)) throw notFound('Huésped no encontrado');
        const h = get('SELECT * FROM habitaciones WHERE id=?', d.habitacion_id);
        if (!h) throw notFound('Habitación no encontrada');
        if (h.estado === 'Mantenimiento') throw conflict('La habitación está en mantenimiento');
        if (get(`SELECT 1 FROM reservas WHERE habitacion_id=? AND estado IN ('Pendiente','Confirmada') AND entrada<? AND ?<${SAL_EF}`, h.id, salidaEf(d.entrada, d.salida), d.entrada)) {
          throw conflict('La habitación ya está reservada en esas fechas');
        }
        const r = db.prepare('INSERT INTO reservas (huesped_id,habitacion_id,entrada,salida,origen,comision,num_huespedes,tipo_estadia) VALUES (?,?,?,?,?,?,?,?)')
          .run(d.huesped_id, h.id, d.entrada, d.salida, origen, Number(d.comision ?? 0), nh, tipo);
        log(u.usuario, 'reserva.crear', String(r.lastInsertRowid));
        return reservas.obtener(r.lastInsertRowid);
      });
    },
    confirmar(id, u) {
      const r = reservas.obtener(id);
      if (r.estado !== 'Pendiente') throw conflict(`No se puede confirmar una reserva ${r.estado}`);
      db.prepare("UPDATE reservas SET estado='Confirmada' WHERE id=?").run(id);
      log(u.usuario, 'reserva.confirmar', String(id));
      return reservas.obtener(id);
    },
    cancelar(id, u) {
      const r = reservas.obtener(id);
      if (!['Pendiente', 'Confirmada'].includes(r.estado)) {
        throw conflict(`No se puede cancelar una reserva ${r.estado}`);
      }
      db.prepare("UPDATE reservas SET estado='Cancelada' WHERE id=?").run(id);
      log(u.usuario, 'reserva.cancelar', String(id));
      return reservas.obtener(id);
    },
  };

  return reservas;
}