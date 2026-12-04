import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb, seed } from '../src/db.js';
import { crearEntornoPrueba } from './helpers.js';

let env;
before(async () => { env = await crearEntornoPrueba(); });
after(() => env.srv.close());

test('rechaza una fecha de transferencia inexistente sin registrar un pago', async () => {
  const token = env.tk.rec;
  const h = await env.call('POST', 'huespedes', {
    nombres: 'Ana Vega', documento: '88990011', tipo_documento: 'dni',
  }, token);
  assert.equal(h.s, 201);
  const r = await env.call('POST', 'reservas', {
    huesped_id: h.d.id, habitacion_id: 1, entrada: '2044-02-25', salida: '2044-02-26',
  }, token);
  assert.equal(r.s, 201);
  const ruta = `pagos/reserva/${r.d.id}`;
  const datos = { monto: 10, medio: 'transferencia', banco: 'Banco', nro_operacion: '123456' };
  const valida = { ...datos, fecha_operacion: '2044-02-29' };
  assert.equal((await env.call('POST', ruta, valida, env.tk.admin)).s, 403);
  assert.equal((await env.call('POST', ruta, { ...datos, fecha_operacion: '2044-02-30' }, token)).s, 400);
  assert.deepEqual(await env.call('GET', ruta, null, env.tk.admin), { s: 200, d: [] });
  assert.equal((await env.call('POST', ruta, valida, token)).s, 201);
});

test('atribuye cada abono a la cuenta de la sesión incluso si luego se elimina la cuenta', async () => {
  const rec = env.tk.rec;
  const admin = env.tk.admin;
  const cuenta = { nombre: 'María Vega', usuario: 'turno-noche', password: 'clave-pruebas', rol: 'recepcionista' };
  const alta = await env.call('POST', 'usuarios', cuenta, admin);
  assert.equal(alta.s, 201);
  const sesion = await env.call('POST', 'login', { usuario: cuenta.usuario, password: cuenta.password });
  assert.equal(sesion.s, 200);

  const h = (await env.call('POST', 'huespedes', {
    nombres: 'Eva Torres', documento: '87123456', tipo_documento: 'dni',
  }, rec)).d;
  const r = (await env.call('POST', 'reservas', {
    huesped_id: h.id, habitacion_id: 1, entrada: '2042-07-01', salida: '2042-07-03',
  }, rec)).d;
  const ruta = `pagos/reserva/${r.id}`;
  const datos = { monto: 20, medio: 'efectivo', registrado_por: 'admin' };
  const primero = await env.call('POST', ruta, datos, sesion.d.token);
  const segundo = await env.call('POST', ruta, datos, rec);
  assert.equal(primero.s, 201);
  assert.equal(segundo.s, 201);
  assert.equal(primero.d.registrado_por, 'turno-noche');
  assert.equal(segundo.d.registrado_por, 'recepcion');

  assert.equal((await env.call('DELETE', `usuarios/${alta.d.id}`, null, admin)).s, 204);
  const pagosReserva = await env.call('GET', ruta, null, admin);
  assert.equal(pagosReserva.s, 200);
  assert.deepEqual(pagosReserva.d.map(p => p.registrado_por), ['turno-noche', 'recepcion']);
  const consulta = await env.call('GET', 'pagos?huesped=87123456', null, admin);
  assert.equal(consulta.s, 200);
  assert.equal(consulta.d.find(p => p.id === primero.d.id)?.registrado_por, 'turno-noche');
  const bitacora = await env.call('GET', 'bitacora', null, admin);
  assert.deepEqual(bitacora.d.filter(e => e.accion === 'pago.registrar' && e.usuario === 'turno-noche').map(e => e.detalle),
    [`pago=${primero.d.id} reserva=${r.id} S/20 efectivo`]);
});

test('migra pagos anteriores sin atribuir un responsable a partir de bitácoras ambiguas', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'luxor-pagos-'));
  const archivo = join(dir, 'luxor.db');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const anterior = openDb(archivo);
  try {
    seed(anterior);
    anterior.exec(`
      DROP TABLE pagos;
      CREATE TABLE pagos (
        id INTEGER PRIMARY KEY, reserva_id INTEGER NOT NULL REFERENCES reservas(id),
        monto REAL NOT NULL CHECK (monto > 0),
        medio TEXT NOT NULL CHECK (medio IN ('efectivo','transferencia','yape')),
        banco TEXT, fecha_operacion TEXT, nro_operacion TEXT,
        creado TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO huespedes (id,nombres,documento,tipo_documento) VALUES (51,'Ana Flores','01234567','dni');
      INSERT INTO reservas (id,huesped_id,habitacion_id,entrada,salida)
        VALUES (91,51,1,'2040-03-10','2040-03-12');
      INSERT INTO pagos (id,reserva_id,monto,medio,creado)
        VALUES (42,91,20,'efectivo','2040-03-10 15:00:00'),
               (43,91,20,'efectivo','2040-03-10 15:00:00');
      INSERT INTO bitacora (usuario,accion,detalle,fecha)
        VALUES ('recepcion','pago.registrar','reserva=91 S/20 efectivo','2040-03-10 15:00:00'),
               ('turno-noche','pago.registrar','reserva=91 S/20 efectivo','2040-03-10 15:00:00');
    `);
  } finally {
    anterior.close();
  }

  openDb(archivo).close();
  const db = openDb(archivo);
  let entorno;
  try {
    entorno = await crearEntornoPrueba(db);
    const consulta = await entorno.call('GET', 'pagos/reserva/91', null, entorno.tk.admin);
    assert.equal(consulta.s, 200);
    assert.deepEqual(consulta.d.map(p => [p.id, p.monto, p.creado, p.registrado_por]), [
      [42, 20, '2040-03-10 15:00:00', null],
      [43, 20, '2040-03-10 15:00:00', null],
    ]);
    const alta = await entorno.call('POST', 'pagos/reserva/91', { monto: 10, medio: 'efectivo' }, entorno.tk.rec);
    assert.equal(alta.s, 201);
    assert.equal(alta.d.registrado_por, 'recepcion');
    assert.equal((await entorno.call('GET', 'reservas/91', null, entorno.tk.rec)).d.pagado, 50);
  } finally {
    if (entorno) await new Promise(resolve => entorno.srv.close(resolve));
    db.close();
  }
});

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
