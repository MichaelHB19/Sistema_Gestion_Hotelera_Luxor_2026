import { tx } from '../db.js';
import { conflict } from '../errors.js';

export function createEstanciasService(db, { get, log }, reservas) {
  return {
    checkIn(id, u) {
      return tx(db, () => {
        const r = reservas.obtener(id);
        if (r.estado !== 'Confirmada') throw conflict('Solo se hace check-in de reservas Confirmadas');
        const h = get('SELECT * FROM habitaciones WHERE id=?', r.habitacion_id);
        if (h.estado === 'Ocupada' || h.estado === 'Mantenimiento') throw conflict(`Habitación ${h.estado}`);
        db.prepare('INSERT INTO checkins (reserva_id,entrada_real) VALUES (?,?)').run(id, new Date().toISOString());
        db.prepare("UPDATE habitaciones SET estado='Ocupada' WHERE id=?").run(h.id);
        log(u.usuario, 'checkin', String(id));
        return reservas.obtener(id);
      });
    },
    checkOut(id, u) {
      return tx(db, () => {
        const c = get('SELECT * FROM checkins WHERE reserva_id=?', id);
        if (!c) throw conflict('La reserva no tiene check-in');
        if (c.salida_real) throw conflict('Check-out ya realizado');
        const r = reservas.obtener(id);
        db.prepare('UPDATE checkins SET salida_real=? WHERE reserva_id=?').run(new Date().toISOString(), id);
        db.prepare("UPDATE reservas SET estado='Concluida' WHERE id=?").run(id);
        db.prepare("UPDATE habitaciones SET estado='Disponible' WHERE id=?").run(r.habitacion_id);
        log(u.usuario, 'checkout', `${id} saldo=${r.saldo}`);
        return { ...reservas.obtener(id), aviso: r.saldo > 0 ? `Saldo pendiente: S/ ${r.saldo}` : null };
      });
    },
  };
}