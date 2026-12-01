import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoPrueba } from './helpers.js';

let env;
before(async () => { env = await crearEntornoPrueba(); });
after(() => env.srv.close());

test('valida medios de pago, límite de saldo, anulación y bloqueo de mantenimiento', async () => {
  const t = env.tk.rec;
  const h = (await env.call('POST', 'huespedes', { nombres: 'Beto', documento: '22222222', tipo_documento: 'dni' }, t)).d;
  const r = (await env.call('POST', 'reservas', { huesped_id: h.id, habitacion_id: 3, entrada: '2031-05-01', salida: '2031-05-03', origen: 'booking', comision: 10 }, t)).d;

  // Validaciones de medio y saldo
  assert.equal((await env.call('POST', `pagos/reserva/${r.id}`, { monto: 50, medio: 'transferencia' }, t)).s, 400);
  assert.equal((await env.call('POST', `pagos/reserva/${r.id}`, { monto: 50, medio: 'tarjeta' }, t)).s, 400);
  assert.equal((await env.call('POST', `pagos/reserva/${r.id}`, { monto: 500, medio: 'efectivo' }, t)).s, 409);

  const p = (await env.call('POST', `pagos/reserva/${r.id}`, { monto: 20, medio: 'efectivo' }, t)).d;
  assert.equal((await env.call('PUT', 'habitaciones/3/estado', { estado: 'Mantenimiento' }, t)).s, 409);

  // Solo se elimina pago si la reserva está Pendiente o Cancelada
  await env.call('POST', `reservas/${r.id}/confirmar`, null, t);
  assert.equal((await env.call('DELETE', 'pagos/' + p.id, null, t)).s, 409);

  await env.call('POST', `reservas/${r.id}/cancelar`, null, t);
  assert.equal((await env.call('DELETE', 'pagos/' + p.id, null, t)).s, 204);
  assert.equal((await env.call('PUT', 'habitaciones/3/estado', { estado: 'Mantenimiento' }, t)).s, 200);
  assert.equal((await env.call('POST', 'reservas', { huesped_id: h.id, habitacion_id: 3, entrada: '2031-06-01', salida: '2031-06-02' }, t)).s, 409);
  assert.ok((await env.call('GET', 'bitacora', null, env.tk.admin)).d.some(x => x.accion === 'pago.eliminar'));
});
