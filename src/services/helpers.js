import { bad } from '../errors.js';

export const DIA = 86400000;
export const SAL_EF = "CASE WHEN salida>entrada THEN salida ELSE date(entrada,'+1 day') END";

export function esFecha(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const fecha = Date.parse(s);
  return Number.isFinite(fecha) && new Date(fecha).toISOString().slice(0, 10) === s;
}
export const noches = (a, b) => Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / DIA));
export const salidaEf = (a, b) => (b > a ? b : new Date(Date.parse(a) + DIA).toISOString().slice(0, 10));

export const req = (o, ...campos) => campos.forEach(c => {
  if (o[c] === undefined || o[c] === null || String(o[c]).trim() === '') {
    throw bad(`Falta el campo: ${c}`);
  }
});

export function createDbHelpers(db) {
  const log = (usuario, accion, detalle) =>
    db.prepare('INSERT INTO bitacora (usuario,accion,detalle) VALUES (?,?,?)').run(usuario, accion, detalle);
  const get = (sql, ...p) => db.prepare(sql).get(...p);
  const all = (sql, ...p) => db.prepare(sql).all(...p);

  const totalReserva = r =>
    noches(r.entrada, r.salida) * (r.tarifa ?? get('SELECT precio FROM habitaciones WHERE id=?', r.habitacion_id).precio);
  const pagado = id => get('SELECT COALESCE(SUM(monto),0) s FROM pagos WHERE reserva_id=?', id).s;
  const conSaldo = r => {
    const total = totalReserva(r);
    const p = pagado(r.id);
    return { ...r, total, pagado: p, saldo: total - p };
  };

  return { log, get, all, totalReserva, pagado, conSaldo };
}
