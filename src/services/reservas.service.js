import { tx } from '../db.js';
import { bad, conflict, notFound } from '../errors.js';
import { esFecha, salidaEf, SAL_EF, req, noches } from './helpers.js';

const EDITABLE = "(r.estado IN ('Pendiente','Confirmada') AND c.id IS NULL)";
const CAMPOS_RESERVA = ['huesped_id', 'habitacion_id', 'entrada', 'salida', 'origen', 'comision', 'num_huespedes', 'tipo_estadia'];

function validarReserva(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw bad('Datos de reserva inválidos');
  req(d, 'huesped_id', 'habitacion_id', 'entrada', 'salida');
  if (!esFecha(d.entrada) || !esFecha(d.salida)) throw bad('Fechas inválidas (AAAA-MM-DD)');
  const tipo_estadia = d.tipo_estadia ?? 'noche';
  if (!['noche', 'horas'].includes(tipo_estadia)) throw bad('Tipo de estadía inválido');
  if (tipo_estadia === 'noche' && d.salida <= d.entrada) throw bad('La salida debe ser posterior a la entrada');
  if (tipo_estadia === 'horas' && d.salida !== d.entrada) throw bad('Una estadía por horas es de un solo día');
  const num_huespedes = Number(d.num_huespedes ?? 1);
  if (!Number.isSafeInteger(num_huespedes) || num_huespedes < 1) throw bad('Número de huéspedes inválido');
  const origen = d.origen ?? 'directo';
  if (!['directo', 'booking', 'airbnb'].includes(origen)) throw bad('Origen inválido');
  const comision = Number(d.comision ?? 0);
  if (!Number.isFinite(comision)) throw bad('Comisión inválida');
  const huesped_id = Number(d.huesped_id);
  const habitacion_id = Number(d.habitacion_id);
  if (!Number.isSafeInteger(huesped_id) || huesped_id < 1) throw bad('Huésped inválido');
  if (!Number.isSafeInteger(habitacion_id) || habitacion_id < 1) throw bad('Habitación inválida');
  return { ...d, huesped_id, habitacion_id, origen, comision, num_huespedes, tipo_estadia };
}

export function createReservasService(db, { get, all, log, conSaldo }) {
  function validarDisponibilidad(d, excluirId = null) {
    if (!get('SELECT 1 FROM huespedes WHERE id=?', d.huesped_id)) throw notFound('Huésped no encontrado');
    const h = get('SELECT * FROM habitaciones WHERE id=?', d.habitacion_id);
    if (!h) throw notFound('Habitación no encontrada');
    if (h.estado === 'Mantenimiento') throw conflict('La habitación está en mantenimiento');
    if (get(`SELECT 1 FROM reservas WHERE habitacion_id=? AND estado IN ('Pendiente','Confirmada')
      AND id IS NOT ? AND entrada<? AND ?<${SAL_EF}`, h.id, excluirId, salidaEf(d.entrada, d.salida), d.entrada)) {
      throw conflict('La habitación ya está reservada en esas fechas');
    }
    return h;
  }

  const reservas = {
    listar({ estado, desde, hasta, criterio } = {}) {
      if ((desde && !esFecha(desde)) || (hasta && !esFecha(hasta)) || (desde && hasta && desde > hasta)) {
        throw bad('Rango de fechas inválido');
      }
      const filtros = [];
      const valores = [];
      if (estado) {
        filtros.push('r.estado=?');
        valores.push(estado);
      }
      if (desde) {
        // El día de salida no ocupa una noche. Una estadía por horas sí ocupa su fecha de entrada.
        filtros.push('(r.entrada>=? OR r.salida>?)');
        valores.push(desde, desde);
      }
      if (hasta) {
        filtros.push('r.entrada<=?');
        valores.push(hasta);
      }
      const busqueda = String(criterio ?? '').trim();
      if (busqueda) {
        filtros.push(`(CAST(r.id AS TEXT)=? OR instr(lower(h.numero), lower(?))>0 OR EXISTS (
          SELECT 1 FROM huespedes hu WHERE hu.id=r.huesped_id
          AND (instr(lower(trim(hu.nombres || ' ' || COALESCE(hu.apellidos, ''))), lower(?))>0
            OR instr(lower(hu.documento), lower(?))>0)
        ))`);
        valores.push(busqueda, busqueda, busqueda, busqueda);
      }
      const donde = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
      const orden = estado ? 'r.entrada' : 'r.entrada DESC';
      const filas = all(`SELECT r.*, h.precio AS precio_habitacion,
        COALESCE(p.pagado, 0) AS pagado, ${EDITABLE} AS editable
        FROM reservas r
        JOIN habitaciones h ON h.id=r.habitacion_id
        LEFT JOIN checkins c ON c.reserva_id=r.id
        LEFT JOIN (SELECT reserva_id, SUM(monto) AS pagado FROM pagos GROUP BY reserva_id) p
          ON p.reserva_id=r.id
        ${donde} ORDER BY ${orden}`, ...valores);
      return filas.map(({ precio_habitacion, pagado, editable, ...r }) => {
        const total = noches(r.entrada, r.salida) * (r.tarifa ?? precio_habitacion);
        return { ...r, editable: Boolean(editable), total, pagado, saldo: total - pagado };
      });
    },
    obtener(id) {
      const r = get(`SELECT r.*, ${EDITABLE} AS editable FROM reservas r
        LEFT JOIN checkins c ON c.reserva_id=r.id WHERE r.id=?`, id);
      if (!r) throw notFound('Reserva no encontrada');
      return conSaldo({ ...r, editable: Boolean(r.editable) });
    },
    crear(d, u) {
      const datos = validarReserva(d);
      return tx(db, () => {
        const h = validarDisponibilidad(datos);
        const r = db.prepare('INSERT INTO reservas (huesped_id,habitacion_id,entrada,salida,origen,comision,num_huespedes,tipo_estadia,tarifa) VALUES (?,?,?,?,?,?,?,?,?)')
          .run(...CAMPOS_RESERVA.map(campo => datos[campo]), h.precio);
        log(u.usuario, 'reserva.crear', String(r.lastInsertRowid));
        return reservas.obtener(r.lastInsertRowid);
      });
    },
    editar(id, d, u) {
      if (!d || typeof d !== 'object' || Array.isArray(d) || !Object.keys(d).length
        || Object.keys(d).some(campo => !CAMPOS_RESERVA.includes(campo))) {
        throw bad('Indica los datos de la reserva que deseas editar');
      }
      return tx(db, () => {
        const r = reservas.obtener(id);
        if (!r.editable) throw conflict('Solo se editan reservas pendientes o confirmadas sin check-in');
        const datos = validarReserva({ ...r, ...d });
        if (r.pagado > 0 && datos.huesped_id !== r.huesped_id) {
          throw conflict('No se puede cambiar el huésped de una reserva con pagos');
        }
        const h = validarDisponibilidad(datos, id);
        const tarifa = datos.habitacion_id === r.habitacion_id ? r.tarifa ?? h.precio : h.precio;
        if (noches(datos.entrada, datos.salida) * tarifa + 1e-9 < r.pagado) {
          throw conflict('El importe de la reserva no puede ser menor que los pagos registrados');
        }
        db.prepare(`UPDATE reservas SET huesped_id=?,habitacion_id=?,entrada=?,salida=?,origen=?,
          comision=?,num_huespedes=?,tipo_estadia=?,tarifa=? WHERE id=?`)
          .run(...CAMPOS_RESERVA.map(campo => datos[campo]), tarifa, id);
        log(u.usuario, 'reserva.editar', String(id));
        return reservas.obtener(id);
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
      return tx(db, () => {
        const r = reservas.obtener(id);
        if (!r.editable) throw conflict('Solo se pueden cancelar reservas pendientes o confirmadas sin check-in');
        db.prepare("UPDATE reservas SET estado='Cancelada' WHERE id=?").run(id);
        log(u.usuario, 'reserva.cancelar', String(id));
        return reservas.obtener(id);
      });
    },
  };

  return reservas;
}
