import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoPrueba } from './helpers.js';

let env;
before(async () => { env = await crearEntornoPrueba(); });
after(() => env.srv.close());

test('rechaza credenciales inválidas y peticiones sin token', async () => {
  assert.equal((await env.call('POST', 'login', { usuario: 'admin', password: 'x' })).s, 401);
  assert.equal((await env.call('GET', 'huespedes')).s, 401);
});

test('devuelve perfil autenticado y cierra sesión correctamente', async () => {
  const sesion = await env.call('POST', 'login', { usuario: 'recepcion', password: 'recepcion123' });
  assert.equal(sesion.s, 200);

  const yo = await env.call('GET', 'yo', null, sesion.d.token);
  assert.equal(yo.s, 200);
  assert.equal(yo.d.rol, 'recepcionista');

  assert.equal((await env.call('POST', 'logout', null, sesion.d.token)).s, 200);
  assert.equal((await env.call('GET', 'yo', null, sesion.d.token)).s, 401);
});