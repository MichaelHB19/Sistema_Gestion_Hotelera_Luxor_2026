import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoPrueba } from './helpers.js';

let env;
before(async () => { env = await crearEntornoPrueba(); });
after(() => env.srv.close());

test('flujo completo: huésped, reserva, solapamiento, check-in, check-out e historial', async () => {
  const t = env.tk.rec;
  const h = (await env.call('POST', 'huespedes', { nombres: 'Ana Prueba', documento: '11111111', tipo_documento: 'dni' }, t)).d;
  assert.equal((await env.call('POST', 'huespedes', { nombres: 'X', documento: '11111111', tipo_documento: 'dni' }, t)).s, 409);

  const r = (await env.call('POST', 'reservas', { huesped_id: h.id, habitacion_id: 1, entrada: '2030-01-10', salida: '2030-01-12' }, t)).d;
  assert.equal(r.total, 120);
  assert.equal(r.estado, 'Pendiente');

  // RV_007: evita doble reserva en fechas cruzadas
  assert.equal((await env.call('POST', 'reservas', { huesped_id: h.id, habitacion_id: 1, entrada: '2030-01-11', salida: '2030-01-13' }, t)).s, 409);
  assert.equal((await env.call('POST', 'checkin/' + r.id, null, t)).s, 409);

  await env.call('POST', `reservas/${r.id}/confirmar`, null, t);
  assert.equal((await env.call('POST', 'checkin/' + r.id, null, t)).d.estado, 'Confirmada');
  assert.equal((await env.call('GET', 'habitaciones?estado=Ocupada', null, t)).d.length, 1);

  await env.call('POST', `pagos/reserva/${r.id}`, { monto: 50, medio: 'yape', banco: 'Yape', fecha_operacion: '2030-01-10', nro_operacion: '123' }, t);
  const out = (await env.call('POST', 'checkout/' + r.id, null, t)).d;
  assert.equal(out.estado, 'Concluida');
  assert.match(out.aviso, /70/);
  assert.equal((await env.call('GET', 'habitaciones?estado=Disponible', null, t)).d.length, 6);
  assert.equal((await env.call('GET', `huespedes/${h.id}/historial`, null, t)).d.length, 1);
});

test('estadía por horas y filtro de habitaciones libres', async () => {
  const t = env.tk.rec;
  const h = (await env.call('POST', 'huespedes', { nombres: 'Cris', documento: '33333333', tipo_documento: 'dni' }, t)).d;
  const r = (await env.call('POST', 'reservas', { huesped_id: h.id, habitacion_id: 2, entrada: '2032-02-02', salida: '2032-02-02', tipo_estadia: 'horas', num_huespedes: 2 }, t)).d;
  assert.equal(r.total, 60);

  const libres = (await env.call('GET', 'habitaciones/libres?entrada=2032-02-02&salida=2032-02-03', null, t)).d;
  assert.equal(libres.some(x => x.id === 2), false);
});

async function registrarHuesped(nombres, documento) {
  const huesped = await env.call('POST', 'huespedes', {
    nombres, documento, tipo_documento: 'dni',
  }, env.tk.rec);
  assert.equal(huesped.s, 201);
  return huesped.d.id;
}

async function crearReserva(huesped_id, habitacion_id, entrada, salida, campos = {}) {
  const reserva = await env.call('POST', 'reservas', {
    huesped_id, habitacion_id, entrada, salida, ...campos,
  }, env.tk.rec);
  assert.equal(reserva.s, 201);
  return reserva.d;
}

test('edita fechas sin solaparse consigo misma y recalcula el saldo con abonos previos', async () => {
  const token = env.tk.rec;
  const huesped = await registrarHuesped('Elena Prado', '47215801');
  const reserva = await crearReserva(huesped, 1, '2043-01-10', '2043-01-12');
  const ruta = `reservas/${reserva.id}`;
  const abono = await env.call('POST', `pagos/reserva/${reserva.id}`, { monto: 20, medio: 'efectivo' }, token);
  assert.equal(abono.s, 201);

  const edicion = await env.call('PUT', ruta, { salida: '2043-01-13' }, token);
  assert.equal(edicion.s, 200);
  assert.deepEqual(
    [edicion.d.entrada, edicion.d.salida, edicion.d.total, edicion.d.pagado, edicion.d.saldo],
    ['2043-01-10', '2043-01-13', 180, 20, 160],
  );
  const guardada = await env.call('GET', ruta, null, token);
  assert.deepEqual(guardada.d, edicion.d);
});

test('combina criterio, estado y rango inclusivo de días ocupados sin modificar reservas', async () => {
  const token = env.tk.rec;
  const lucia = await registrarHuesped('Lucía Torres', '47215802');
  const mario = await registrarHuesped('Mario Valle', '47215803');
  const cruzaDesde = await crearReserva(lucia, 1, '2045-02-26', '2045-03-03');
  const porHoras = await crearReserva(lucia, 2, '2045-03-05', '2045-03-05', { tipo_estadia: 'horas' });
  const saleAlInicio = await crearReserva(lucia, 4, '2045-02-27', '2045-03-01');
  const posterior = await crearReserva(lucia, 1, '2045-03-06', '2045-03-08');
  const otroHuesped = await crearReserva(mario, 4, '2045-03-02', '2045-03-04');
  await crearReserva(lucia, 3, '2045-03-01', '2045-03-02');
  for (const r of [cruzaDesde, porHoras, saleAlInicio, posterior, otroHuesped]) {
    assert.equal((await env.call('POST', `reservas/${r.id}/confirmar`, null, token)).s, 201);
  }
  const antes = await env.call('GET', 'bitacora', null, token);

  const rango = new URLSearchParams({ desde: '2045-03-01', hasta: '2045-03-05', estado: 'Confirmada', criterio: 'lucía' });
  const listado = await env.call('GET', `reservas?${rango}`, null, token);
  assert.equal(listado.s, 200);
  assert.deepEqual(listado.d.map(r => r.id), [cruzaDesde.id, porHoras.id]);
  assert.deepEqual((await env.call('GET', `reservas/${porHoras.id}`, null, token)).d, listado.d[1]);
  assert.deepEqual((await env.call('GET', 'bitacora', null, token)).d, antes.d);
});

test('mueve una reserva confirmada, aplica la nueva tarifa y conserva el cambio ante un cruce', async () => {
  const token = env.tk.rec;
  const huesped = await registrarHuesped('Carla Díaz', '47215804');
  const reserva = await crearReserva(huesped, 1, '2046-04-10', '2046-04-12');
  await crearReserva(huesped, 3, '2046-04-12', '2046-04-14');
  const ruta = `reservas/${reserva.id}`;
  assert.equal((await env.call('POST', `${ruta}/confirmar`, null, token)).s, 201);

  const editada = await env.call('PUT', ruta, {
    habitacion_id: 3, entrada: '2046-04-11', origen: 'booking', comision: 5, num_huespedes: 2,
  }, token);
  assert.equal(editada.s, 200);
  assert.deepEqual(
    [editada.d.estado, editada.d.habitacion_id, editada.d.total, editada.d.origen, editada.d.comision, editada.d.num_huespedes],
    ['Confirmada', 3, 90, 'booking', 5, 2],
  );
  const libres = await env.call('GET', 'habitaciones/libres?entrada=2046-04-11&salida=2046-04-12', null, token);
  assert.equal(libres.s, 200);
  assert.equal(libres.d.some(h => h.id === 1), true);
  assert.equal(libres.d.some(h => h.id === 3), false);

  const cruce = await env.call('PUT', ruta, { salida: '2046-04-13' }, token);
  assert.equal(cruce.s, 409);
  assert.match(cruce.d.error, /ya está reservada/);
  assert.deepEqual((await env.call('GET', ruta, null, token)).d, editada.d);
});

test('protege los pagos, permisos y reservas con check-in al editar', async () => {
  const token = env.tk.rec;
  const huesped = await registrarHuesped('Rosa Vega', '47215805');
  const otroHuesped = await registrarHuesped('Nicolás Sol', '47215806');
  const reserva = await crearReserva(huesped, 1, '2047-05-10', '2047-05-12');
  const ruta = `reservas/${reserva.id}`;
  assert.equal((await env.call('POST', `pagos/reserva/${reserva.id}`, { monto: 100, medio: 'efectivo' }, token)).s, 201);
  const antes = await env.call('GET', ruta, null, token);

  assert.equal((await env.call('PUT', ruta, { salida: '2047-05-11' }, token)).s, 409);
  assert.equal((await env.call('PUT', ruta, { huesped_id: otroHuesped }, token)).s, 409);
  assert.equal((await env.call('PUT', ruta, { estado: 'Concluida' }, token)).s, 400);
  assert.equal((await env.call('PUT', ruta, { salida: '2047-06-31' }, token)).s, 400);
  assert.equal((await env.call('PUT', ruta, { salida: '2047-05-15' }, env.tk.admin)).s, 403);
  assert.deepEqual((await env.call('GET', ruta, null, token)).d, antes.d);

  assert.equal((await env.call('POST', `${ruta}/confirmar`, null, token)).s, 201);
  assert.equal((await env.call('POST', `checkin/${reserva.id}`, null, token)).s, 201);
  assert.equal((await env.call('GET', ruta, null, token)).d.editable, false);
  assert.equal((await env.call('PUT', ruta, { habitacion_id: 2 }, token)).s, 409);
  assert.equal((await env.call('GET', ruta, null, token)).d.habitacion_id, 1);
});

test('el cambio de tarifa de una habitación solo afecta las reservas nuevas', async () => {
  const token = env.tk.rec;
  const huesped = await registrarHuesped('Luis Vera', '47215902');
  const reserva = await crearReserva(huesped, 5, '2049-07-10', '2049-07-11');
  assert.equal((await env.call('POST', `pagos/reserva/${reserva.id}`, {
    monto: reserva.total, medio: 'efectivo',
  }, token)).s, 201);
  assert.equal((await env.call('PUT', 'habitaciones/5', { precio: 10 }, token)).s, 200);
  const guardada = (await env.call('GET', `reservas/${reserva.id}`, null, token)).d;
  assert.deepEqual([guardada.total, guardada.saldo], [reserva.total, 0]);
  const listado = (await env.call('GET', `reservas?criterio=${reserva.id}`, null, token)).d;
  assert.deepEqual([listado[0].total, listado[0].saldo], [reserva.total, 0]);
  const nueva = await crearReserva(huesped, 5, '2049-07-12', '2049-07-13');
  assert.equal(nueva.total, 10);
});

test('una estadía iniciada conserva su reserva y bloquea la habitación ante una cancelación', async () => {
  const token = env.tk.rec;
  const huesped = await registrarHuesped('Celia Vera', '47215901');
  const reserva = await crearReserva(huesped, 2, '2048-07-10', '2048-07-12');
  const ruta = `reservas/${reserva.id}`;
  assert.equal((await env.call('POST', `${ruta}/confirmar`, null, token)).s, 201);
  assert.equal((await env.call('POST', `checkin/${reserva.id}`, null, token)).s, 201);
  try {
    assert.equal((await env.call('POST', `${ruta}/cancelar`, null, token)).s, 409);
    assert.equal((await env.call('GET', ruta, null, token)).d.estado, 'Confirmada');
    const libres = await env.call('GET', 'habitaciones/libres?entrada=2048-07-10&salida=2048-07-12', null, token);
    assert.equal(libres.d.some(h => h.id === 2), false);
  } finally {
    await env.call('POST', `checkout/${reserva.id}`, null, token);
  }
});

test('rechaza rangos inválidos y devuelve un listado vacío si no hay coincidencias', async () => {
  const token = env.tk.admin;
  for (const rango of [
    'desde=2044-02-30',
    'hasta=31-12-2044',
    'desde=2044-03-10&hasta=2044-03-09',
  ]) {
    const consulta = await env.call('GET', `reservas?${rango}`, null, token);
    assert.equal(consulta.s, 400);
    assert.equal(consulta.d.error, 'Rango de fechas inválido');
  }
  const consulta = await env.call('GET', 'reservas?criterio=NO-COINCIDE', null, token);
  assert.deepEqual(consulta, { s: 200, d: [] });
});
