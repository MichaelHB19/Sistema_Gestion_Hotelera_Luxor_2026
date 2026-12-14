import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoPrueba } from './helpers.js';

let env;
before(async () => { env = await crearEntornoPrueba(); });
after(() => env.srv.close());

test('admin tiene acceso total (configuración, usuarios y operación); recepción opera pero no configura ni gestiona usuarios', async () => {
  // Admin consulta estadísticas, reportes, reservas y bitácora
  assert.equal('dinero_acumulado' in (await env.call('GET', 'estadisticas', null, env.tk.admin)).d, true);
  assert.equal((await env.call('GET', 'reportes/saldos', null, env.tk.admin)).s, 200);
  assert.equal((await env.call('GET', 'reservas', null, env.tk.admin)).s, 200);
  assert.equal((await env.call('GET', 'bitacora', null, env.tk.admin)).s, 200);

  // Admin sí puede operar en la versión plantilla
  const hAdmin = await env.call('POST', 'huespedes', { nombres: 'Carlos Ruiz', documento: '70112233', tipo_documento: 'dni' }, env.tk.admin);
  assert.equal(hAdmin.s, 201);
  assert.equal((await env.call('PUT', 'habitaciones/1/estado', { estado: 'Mantenimiento' }, env.tk.admin)).s, 200);
  assert.equal((await env.call('PUT', 'habitaciones/1/estado', { estado: 'Disponible' }, env.tk.admin)).s, 200);

  // Recepción consulta usuarios/configuración pero no crea cuentas ni altera configuración global
  assert.equal((await env.call('GET', 'usuarios', null, env.tk.rec)).s, 200);
  assert.equal((await env.call('GET', 'config', null, env.tk.rec)).s, 200);
  assert.equal((await env.call('POST', 'usuarios', { nombre: 'N', usuario: 'n', password: 'larga1234', rol: 'recepcionista' }, env.tk.rec)).s, 403);
  assert.equal((await env.call('PUT', 'config', { hotel_nombre: 'Otro Hotel' }, env.tk.rec)).s, 403);

  // Admin sí gestiona usuarios y configuración
  assert.equal((await env.call('POST', 'usuarios', { nombre: 'N', usuario: 'n', password: 'corta', rol: 'recepcionista' }, env.tk.admin)).s, 400);
  const nuevo = await env.call('POST', 'usuarios', { nombre: 'N', usuario: 'n', password: 'larga1234', rol: 'recepcionista' }, env.tk.admin);
  assert.equal(nuevo.s, 201);
  assert.equal((await env.call('DELETE', `usuarios/${nuevo.d.id}`, null, env.tk.admin)).s, 204);
});