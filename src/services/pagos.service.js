import { tx } from '../db.js';
import { bad, conflict, notFound } from '../errors.js';
import { esFecha, req } from './helpers.js';

const medios = ['efectivo', 'transferencia', 'yape'];

export function createPagosService(db, { get, all, log }, reservas) {
  return {
    listar: reserva_id => all('SELECT * FROM pagos WHERE reserva_id=? ORDER BY id', reserva_id),
    consultar({ huesped = '', desde = '', hasta = '', medio = '' } = {}) {
      if ((desde && !esFecha(desde)) || (hasta && !esFecha(hasta))) throw bad('Fecha inválida');
      if (desde && hasta && desde > hasta) throw bad('La fecha inicial debe preceder o coincidir con la final');
      if (medio && !medios.includes(medio)) throw bad('Medio de pago inválido');
      const criterio = huesped.trim();
      return all(`
        WITH consulta AS (
          SELECT p.*, r.estado AS estado_reserva,
                 trim(h.nombres || ' ' || COALESCE(h.apellidos, '')) AS huesped, h.documento,
                 COALESCE(date(p.fecha_operacion), date(p.creado, '-5 hours')) AS fecha
          FROM pagos p JOIN reservas r ON r.id = p.reserva_id
          JOIN huespedes h ON h.id = r.huesped_id
        )
        SELECT id, reserva_id, monto, medio, banco, fecha_operacion, nro_operacion,
               creado, registrado_por, estado_reserva, huesped, fecha
        FROM consulta
        WHERE (? = '' OR instr(lower(huesped), lower(?)) > 0 OR instr(lower(documento), lower(?)) > 0)
          AND (? = '' OR fecha >= ?)
          AND (? = '' OR fecha <= ?)
          AND (? = '' OR medio = ?)
        ORDER BY fecha DESC, creado DESC, id DESC
      `, criterio, criterio, criterio, desde, desde, hasta, hasta, medio, medio);
    },
    registrar(reserva_id, d, u) {
      req(d, 'monto', 'medio');
      const monto = Number(d.monto);
      if (!(monto > 0)) throw bad('El monto debe ser mayor a 0');
      if (!medios.includes(d.medio)) {
        throw bad('Medio de pago inválido (sin tarjeta ni pasarelas)');
      }
      if (d.medio !== 'efectivo') req(d, 'banco', 'fecha_operacion', 'nro_operacion');
      if (d.fecha_operacion != null && !esFecha(d.fecha_operacion)) throw bad('Fecha de operación inválida');
      return tx(db, () => {
        const r = reservas.obtener(reserva_id);
        if (r.estado === 'Cancelada') throw conflict('La reserva está cancelada');
        if (monto > r.saldo + 1e-9) throw conflict(`El monto excede el saldo (S/ ${r.saldo})`);
        const { lastInsertRowid: pagoId } = db.prepare(`
          INSERT INTO pagos (reserva_id,monto,medio,banco,fecha_operacion,nro_operacion,registrado_por)
          VALUES (?,?,?,?,?,?,?)
        `).run(reserva_id, monto, d.medio, d.banco ?? null, d.fecha_operacion ?? null, d.nro_operacion ?? null, u.usuario);
        log(u.usuario, 'pago.registrar', `pago=${pagoId} reserva=${reserva_id} S/${monto} ${d.medio}`);
        return get('SELECT * FROM pagos WHERE id=?', pagoId);
      });
    },
    eliminar(id, u) {
      tx(db, () => {
        const p = get('SELECT * FROM pagos WHERE id=?', id);
        if (!p) throw notFound('Pago no encontrado');
        const r = get('SELECT estado FROM reservas WHERE id=?', p.reserva_id);
        if (!['Pendiente', 'Cancelada'].includes(r.estado)) {
          throw conflict('Solo se elimina un pago de reservas Pendientes o Canceladas');
        }
        db.prepare('DELETE FROM pagos WHERE id=?').run(id);
        log(u.usuario, 'pago.eliminar', JSON.stringify(p));
      });
    },
  };
}
