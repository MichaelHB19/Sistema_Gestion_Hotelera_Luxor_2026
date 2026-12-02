import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoPrueba } from './helpers.js';

let env;
before(async () => { env = await crearEntornoPrueba(); });
after(() => env.srv.close());

test('consulta pagos por huésped, fecha y modalidad en orden descendente', async () => {
  const rec = env.tk.rec;
  const admin = env.tk.admin;
  const h = (await env.call('POST', 'huespedes', {
    nombres: 'Lucía Flores', documento: '87654321', tipo_documento: 'dni',
  }, rec)).d;
  const r = (await env.call('POST', 'reservas', {
    huesped_id: h.id, habitacion_id: 1, entrada: '2042-05-01', salida: '2042-05-03',
  }, rec)).d;

  const registrar = async (fecha, medio = 'yape') => {
    const res = await env.call('POST', `pagos/reserva/${r.id}`, {
      monto: 10, medio, fecha_operacion: fecha, banco: 'Banco', nro_operacion: fecha,
    }, rec);
    assert.equal(res.s, 201);
    return res.d;
  };
  const reciente = await registrar('2042-05-03');
  const anterior = await registrar('2042-05-02');
  await registrar('2042-05-01');
  await registrar('2042-05-03', 'transferencia');

  const consulta = 'pagos?huesped=87654321&desde=2042-05-02&hasta=2042-05-03&medio=yape';
  const resultado = await env.call('GET', consulta, null, admin);
  assert.equal(resultado.s, 200);
  assert.deepEqual(resultado.d.map(p => p.id), [reciente.id, anterior.id]);
  assert.equal(resultado.d[0].huesped, 'Lucía Flores');
  assert.equal(resultado.d[0].reserva_id, r.id);
  assert.deepEqual((await env.call('GET', 'pagos?huesped=Flores&medio=yape', null, rec)).d.slice(0, 2).map(p => p.id), [reciente.id, anterior.id]);
  assert.deepEqual((await env.call('GET', 'pagos?huesped=Inexistente', null, rec)).d, []);
  assert.equal((await env.call('GET', 'pagos?desde=2042-02-30', null, rec)).s, 400);
  assert.equal((await env.call('GET', 'pagos?desde=2042-05-03&hasta=2042-05-02', null, rec)).s, 400);
  assert.equal((await env.call('GET', 'pagos?medio=tarjeta', null, rec)).s, 400);
});

test('valida medios de pago, límite de saldo, anulación y bloqueo de mantenimiento', async () => {
  const t = env.tk.rec;
  const h = (await env.call('POST', 'huespedes', { nombres: 'Beto', documento: '22222222', tipo_documento: 'dni' }, t)).d;
  const r = (await env.call('POST', 'reservas', { huesped_id: h.id, habitacion_id: 3, entrada: '2031-05-01', salida: '2031-05-03', origen: 'booking', comision: 10 }, t)).d;

  // Validaciones de medio y saldo
  assert.equal((await env.call('POST', `pagos/reserva/${r.id}`, { monto: 50, medio: 'transferencia' }, t)).s, 400);
  assert.equal((await env.call('POST', `pagos/reserva/${r.id}`, { monto: 50, medio: 'tarjeta' }, t)).s, 400);
  assert.equal((await env.call('POST', `pagos/reserva/${r.id}`, { monto: 500, medio: 'efectivo' }, t)).s, 409);

  const p = (await env.call('POST', `pagos/reserva/${r.id}`, { monto: 20, medio: 'efectivo' }, t)).d;
  assert.equal((await env.call('DELETE', 'pagos/' + p.id, null, env.tk.admin)).s, 403);
  assert.equal((await env.call('PUT', 'habitaciones/3/estado', { estado: 'Mantenimiento' }, t)).s, 409);

  // Solo se elimina pago si la reserva está Pendiente o Cancelada
  await env.call('POST', `reservas/${r.id}/confirmar`, null, t);
  assert.equal((await env.call('DELETE', 'pagos/' + p.id, null, t)).s, 409);

  await env.call('POST', `reservas/${r.id}/cancelar`, null, t);
  assert.equal((await env.call('DELETE', 'pagos/' + p.id, null, t)).s, 204);
  assert.equal((await env.call('GET', `reservas/${r.id}`, null, t)).d.pagado, 0);
  assert.deepEqual((await env.call('GET', `pagos/reserva/${r.id}`, null, t)).d, []);
  assert.equal((await env.call('PUT', 'habitaciones/3/estado', { estado: 'Mantenimiento' }, t)).s, 200);
  assert.equal((await env.call('POST', 'reservas', { huesped_id: h.id, habitacion_id: 3, entrada: '2031-06-01', salida: '2031-06-02' }, t)).s, 409);
  assert.ok((await env.call('GET', 'bitacora', null, env.tk.admin)).d.some(x => x.accion === 'pago.eliminar'));
});
