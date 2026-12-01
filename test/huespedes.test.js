import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoPrueba } from './helpers.js';

let env;
before(async () => { env = await crearEntornoPrueba(); });
after(() => env.srv.close());

test('rechaza nombres inválidos al editar y conserva el perfil', async () => {
  const t = env.tk.rec;
  const perfil = { nombres: 'Ángela Quispe', documento: '74125896', contacto: '987654321' };
  const alta = await env.call('POST', 'huespedes', perfil, t);
  assert.equal(alta.s, 201);

  for (const nombres of ['', '   ', null, 123, 'Ángela 2']) {
    const intento = await env.call('PUT', `huespedes/${alta.d.id}`, { nombres, contacto: '000000000' }, t);
    assert.equal(intento.s, 400, `Nombre: ${JSON.stringify(nombres)}`);
    const consulta = await env.call('GET', `huespedes?documento=${perfil.documento}`, null, t);
    assert.deepEqual(consulta.d, [alta.d]);
  }
});

test('recepción actualiza el perfil y conserva el documento original', async () => {
  const t = env.tk.rec;
  const alta = await env.call('POST', 'huespedes', { nombres: 'Luis Díaz', documento: '45123678' }, t);
  assert.equal(alta.s, 201);
  const ruta = `huespedes/${alta.d.id}`;
  const datos = { nombres: 'Luis Núñez', procedencia: 'Arequipa', contacto: '912345678', documento: '00000000' };

  assert.equal((await env.call('PUT', ruta, datos, env.tk.admin)).s, 403);
  const edicion = await env.call('PUT', ruta, datos, t);
  assert.equal(edicion.s, 200);

  const consulta = await env.call('GET', 'huespedes?documento=45123678', null, t);
  assert.deepEqual(consulta.d, [{ ...alta.d, ...datos, documento: '45123678' }]);
});

test('rechaza una edición sin objeto de datos y admite cambios parciales', async () => {
  const t = env.tk.rec;
  const alta = await env.call('POST', 'huespedes', { nombres: 'José Ramos', documento: '35214678' }, t);
  assert.equal(alta.s, 201);
  const ruta = `huespedes/${alta.d.id}`;

  assert.equal((await env.call('PUT', ruta, ['José'], t)).s, 400);
  const edicion = await env.call('PUT', ruta, { contacto: '987123456' }, t);
  assert.equal(edicion.s, 200);
  assert.deepEqual(edicion.d, { ...alta.d, contacto: '987123456' });
});
