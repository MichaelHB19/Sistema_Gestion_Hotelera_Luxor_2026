import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { createApp } from '../src/server.js';

test('flujo de configuración inicial y catálogos dinámicos de la plantilla', async t => {
  const db = openDb(':memory:');
  const srv = createApp(db);
  await new Promise(r => srv.listen(0, r));
  const base = 'http://localhost:' + srv.address().port;

  t.after(async () => {
    await new Promise(r => srv.close(r));
    db.close();
  });

  const call = async (m, p, b, tk) => {
    const r = await fetch(`${base}/api/${p}`, {
      method: m,
      headers: {
        'content-type': 'application/json',
        ...(tk ? { authorization: `Bearer ${tk}` } : {}),
      },
      body: b ? JSON.stringify(b) : undefined,
    });
    return { s: r.status, d: r.status === 204 ? null : await r.json() };
  };

  // 1. Antes de configurar, configurado debe ser false
  const pubAntes = await call('GET', 'config/publica');
  assert.equal(pubAntes.s, 200);
  assert.equal(pubAntes.d.configurado, false);

  // 2. Ejecutar asistente inicial
  const init = await call('POST', 'config/inicial', {
    hotel_nombre: 'Gran Hotel Cusco',
    hotel_subtitulo: 'Boutique & Spa',
    moneda: '$',
    admin_nombre: 'Elena Quispe',
    admin_usuario: 'elena',
    admin_password: 'claveSegura2026',
    tipos_habitacion: ['suite', 'bungalow'],
    medios_pago: [
      { id: 'efectivo', nombre: 'Efectivo', requiere_detalle: false },
      { id: 'plin', nombre: 'Plin', requiere_detalle: true },
    ],
  });
  assert.equal(init.s, 201);
  assert.equal(init.d.configurado, true);
  assert.equal(init.d.hotel_nombre, 'Gran Hotel Cusco');
  assert.equal(init.d.moneda, '$');

  // 3. No permite volver a ejecutar la configuración inicial
  const reintento = await call('POST', 'config/inicial', {
    hotel_nombre: 'Otro',
    admin_nombre: 'Otro',
    admin_usuario: 'otro',
    admin_password: 'claveSegura2026',
  });
  assert.equal(reintento.s, 409);

  // 4. Iniciar sesión con el administrador creado y validar catálogos personalizados
  const login = await call('POST', 'login', { usuario: 'elena', password: 'claveSegura2026' });
  assert.equal(login.s, 200);
  const tk = login.d.token;

  // Rechaza tipo no configurado ('matrimonial') y acepta 'bungalow'
  assert.equal((await call('POST', 'habitaciones', { numero: '10', tipo: 'matrimonial', precio: 100 }, tk)).s, 400);
  const hab = await call('POST', 'habitaciones', { numero: '10', tipo: 'bungalow', precio: 150 }, tk);
  assert.equal(hab.s, 201);
  assert.equal(hab.d.tipo, 'bungalow');
});