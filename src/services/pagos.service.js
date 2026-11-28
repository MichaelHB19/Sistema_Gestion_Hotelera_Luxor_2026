import { tx } from '../db.js';
import { bad, conflict, notFound } from '../errors.js';
import { req } from './helpers.js';

export function createPagosService(db, { get, all, log }, reservas) {
  return {
    listar: reserva_id => all('SELECT * FROM pagos WHERE reserva_id=? ORDER BY id', reserva_id),
    registrar(reserva_id, d, u) {
      req(d, 'monto', 'medio');
      const monto = Number(d.monto);
      if (!(monto > 0)) throw bad('El monto debe ser mayor a 0');
      if (!['efectivo', 'transferencia', 'yape'].includes(d.medio)) {
        throw bad('Medio de pago inválido (sin tarjeta ni pasarelas)');
      }
      if (d.medio !== 'efectivo') req(d, 'banco', 'fecha_operacion', 'nro_operacion');
      return tx(db, () => {
        const r = reservas.obtener(reserva_id);
        if (r.estado === 'Cancelada') throw conflict('La reserva está cancelada');
        if (monto > r.saldo + 1e-9) throw conflict(`El monto excede el saldo (S/ ${r.saldo})`);
        const x = db.prepare('INSERT INTO pagos (reserva_id,monto,medio,banco,fecha_operacion,nro_operacion) VALUES (?,?,?,?,?,?)')
          .run(reserva_id, monto, d.medio, d.banco ?? null, d.fecha_operacion ?? null, d.nro_operacion ?? null);
        log(u.usuario, 'pago.registrar', `reserva=${reserva_id} S/${monto} ${d.medio}`);
        return get('SELECT * FROM pagos WHERE id=?', x.lastInsertRowid);
      });
    },
    eliminar(id, u) {
      const p = get('SELECT * FROM pagos WHERE id=?', id);
      if (!p) throw notFound('Pago no encontrado');
      const r = get('SELECT estado FROM reservas WHERE id=?', p.reserva_id);
      if (!['Pendiente', 'Cancelada'].includes(r.estado)) {
        throw conflict('Solo se elimina un pago de reservas Pendientes o Canceladas');
      }
      db.prepare('DELETE FROM pagos WHERE id=?').run(id);
      log(u.usuario, 'pago.eliminar', JSON.stringify(p));
    },
  };
}