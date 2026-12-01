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
