import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoPrueba } from './helpers.js';

let env;
before(async () => { env = await crearEntornoPrueba(); });
after(() => env.srv.close());

test('admin consulta toda la operación y gestiona usuarios; recepción opera todo y solo lee usuarios', async () => {
  // Admin consulta estadísticas, reportes, reservas, habitaciones libres y bitácora
  assert.equal('dinero_acumulado' in (await env.call('GET', 'estadisticas', null, env.tk.admin)).d, true);
  assert.equal((await env.call('GET', 'reportes/saldos', null, env.tk.admin)).s, 200);
  assert.equal((await env.call('GET', 'reservas', null, env.tk.admin)).s, 200);
  assert.equal((await env.call('GET', 'habitaciones/libres?entrada=2030-05-01&salida=2030-05-02', null, env.tk.admin)).s, 200);
  assert.equal((await env.call('GET', 'bitacora', null, env.tk.admin)).s, 200);

  // Admin bloqueado en mutaciones operativas
  assert.equal((await env.call('POST', 'huespedes', { nombres: 'a', documento: '2' }, env.tk.admin)).s, 403);
  assert.equal((await env.call('PUT', 'habitaciones/1/estado', { estado: 'Mantenimiento' }, env.tk.admin)).s, 403);
  assert.equal((await env.call('DELETE', 'habitaciones/6', null, env.tk.admin)).s, 403);

  // Recepción consulta usuarios/bitácora pero no crea ni elimina cuentas
  assert.equal((await env.call('GET', 'usuarios', null, env.tk.rec)).s, 200);
  assert.equal((await env.call('GET', 'bitacora', null, env.tk.rec)).s, 200);
  assert.equal((await env.call('POST', 'usuarios', { nombre: 'N', usuario: 'n', password: 'larga1234', rol: 'recepcionista' }, env.tk.rec)).s, 403);

  // Admin sí gestiona usuarios
  assert.equal((await env.call('POST', 'usuarios', { nombre: 'N', usuario: 'n', password: 'corta', rol: 'recepcionista' }, env.tk.admin)).s, 400);
  const nuevo = await env.call('POST', 'usuarios', { nombre: 'N', usuario: 'n', password: 'larga1234', rol: 'recepcionista' }, env.tk.admin);
  assert.equal(nuevo.s, 201);
  assert.equal((await env.call('DELETE', `usuarios/${nuevo.d.id}`, null, env.tk.admin)).s, 204);
});