import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoPrueba } from './helpers.js';

test('la consulta exige criterio, ordena por apellidos y permite leer la ficha', async t => {
  const { call, tk, srv } = await crearEntornoPrueba();
  t.after(() => new Promise(resolve => srv.close(resolve)));
  const alta = async (nombres, apellidos, documento) => {
    const r = await call('POST', 'huespedes', { nombres, apellidos, documento, tipo_documento: 'pasaporte' }, tk.rec);
    assert.equal(r.s, 201);
    return r.d;
  };
  const z = await alta('Ana', 'Zea Torres', 'CONS-01');
  const a = await alta('Bruno', 'Álvarez Soto', 'CONS-02');
  assert.equal((await call('GET', 'huespedes/consulta?criterio=%20', null, tk.admin)).s, 400);
  const listado = await call('GET', 'huespedes/consulta?tipo_documento=pasaporte', null, tk.admin);
  assert.deepEqual(listado.d.map(h => h.id), [a.id, z.id]);
  assert.deepEqual((await call('GET', 'huespedes/consulta?criterio=alvarez', null, tk.admin)).d.map(h => h.id), [a.id]);
  const detalle = await call('GET', `huespedes/${a.id}`, null, tk.admin);
  assert.equal(detalle.s, 200);
  assert.equal(detalle.d.apellidos, 'Álvarez Soto');
  assert.equal((await call('GET', `huespedes/${a.id}`, null)).s, 401);
});

let env;
before(async () => { env = await crearEntornoPrueba(); });
after(() => env.srv.close());

test('la clave documental admite el mismo número en tipos distintos y rechaza duplicados', async () => {
  const t = env.tk.rec;
  const perfil = { nombres: 'Ana Prado', documento: '06001234' };
  const dni = await env.call('POST', 'huespedes', { ...perfil, tipo_documento: 'dni' }, t);
  const pasaporte = await env.call('POST', 'huespedes', { ...perfil, tipo_documento: 'pasaporte' }, t);
  assert.equal(dni.s, 201);
  assert.equal(pasaporte.s, 201);
  assert.notEqual(dni.d.id, pasaporte.d.id);
  assert.equal(dni.d.tipo_documento, 'dni');
  assert.equal(pasaporte.d.tipo_documento, 'pasaporte');
  assert.equal(dni.d.documento, '06001234');
  assert.equal((await env.call('POST', 'huespedes', { ...perfil, tipo_documento: 'dni' }, t)).s, 409);
});

test('rechaza identificaciones inválidas sin registrar huéspedes', async () => {
  const t = env.tk.rec;
  const antes = await env.call('GET', 'huespedes', null, t);
  const perfil = { nombres: 'Sofía Ortiz', tipo_documento: 'dni', documento: '85123456' };

  for (const campos of [
    { tipo_documento: undefined },
    { tipo_documento: 'otro' },
    { documento: '8512345' },
    { documento: 85123456 },
    { tipo_documento: 'pasaporte', documento: 'P@123' },
    { nombres: 'Sofía 2' },
  ]) {
    const alta = await env.call('POST', 'huespedes', { ...perfil, ...campos }, t);
    assert.equal(alta.s, 400, JSON.stringify(campos));
  }
  assert.deepEqual((await env.call('GET', 'huespedes', null, t)).d, antes.d);
});

test('consulta por tipo y prefijo de documento sin mezclar coincidencias', async () => {
  const t = env.tk.rec;
  const perfil = { nombres: 'Paola Rojas', documento: ' ab-0456 ' };
  const pasaporte = await env.call('POST', 'huespedes', { ...perfil, tipo_documento: 'pasaporte' }, t);
  const carne = await env.call('POST', 'huespedes', { ...perfil, tipo_documento: 'carne_extranjeria' }, t);
  assert.equal(pasaporte.s, 201);
  assert.equal(carne.s, 201);
  assert.equal(pasaporte.d.documento, 'AB-0456');
  assert.equal((await env.call('POST', 'huespedes', {
    ...perfil, documento: 'AB-0456', tipo_documento: 'pasaporte',
  }, t)).s, 409);

  const consulta = await env.call('GET', 'huespedes?tipo_documento=pasaporte&documento=ab-', null, t);
  assert.equal(consulta.s, 200);
  assert.deepEqual(consulta.d, [pasaporte.d]);
  assert.deepEqual((await env.call('GET', 'huespedes?documento=%25', null, t)).d, []);
  assert.equal((await env.call('GET', 'huespedes?tipo_documento=otro', null, t)).s, 400);
});

test('rechaza nombres inválidos al editar y conserva el perfil', async () => {
  const t = env.tk.rec;
  const perfil = { nombres: 'Ángela Quispe', documento: '74125896', tipo_documento: 'dni', contacto: '987654321' };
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
  const alta = await env.call('POST', 'huespedes', { nombres: 'Luis Díaz', documento: '45123678', tipo_documento: 'dni' }, t);
  assert.equal(alta.s, 201);
  const ruta = `huespedes/${alta.d.id}`;
  const datos = { nombres: 'Luis Núñez', procedencia: 'Arequipa', contacto: '912345678',
    documento: '00000000', tipo_documento: 'pasaporte' };

  assert.equal((await env.call('PUT', ruta, datos, env.tk.admin)).s, 403);
  const edicion = await env.call('PUT', ruta, datos, t);
  assert.equal(edicion.s, 200);

  const consulta = await env.call('GET', 'huespedes?documento=45123678', null, t);
  assert.deepEqual(consulta.d, [{ ...alta.d, ...datos, documento: '45123678', tipo_documento: 'dni' }]);
});

test('rechaza una edición sin objeto de datos y admite cambios parciales', async () => {
  const t = env.tk.rec;
  const alta = await env.call('POST', 'huespedes', { nombres: 'José Ramos', documento: '35214678', tipo_documento: 'dni' }, t);
  assert.equal(alta.s, 201);
  const ruta = `huespedes/${alta.d.id}`;

  assert.equal((await env.call('PUT', ruta, ['José'], t)).s, 400);
  const edicion = await env.call('PUT', ruta, { contacto: '987123456' }, t);
  assert.equal(edicion.s, 200);
  assert.deepEqual(edicion.d, { ...alta.d, contacto: '987123456' });
});
