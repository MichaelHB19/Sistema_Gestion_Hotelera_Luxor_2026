import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb, seed } from '../src/db.js';
import { crearEntornoPrueba } from './helpers.js';

test('migra huéspedes de una base anterior y conserva la relación con reservas', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'luxor-identificacion-'));
  const archivo = join(dir, 'luxor.db');
  let db, entorno;
  t.after(async () => {
    if (entorno) await new Promise(resolve => entorno.srv.close(resolve));
    db?.close();
    if (existsSync(archivo)) unlinkSync(archivo);
    rmdirSync(dir);
  });

  const anterior = openDb(archivo);
  try {
    seed(anterior);
    anterior.exec(`
      PRAGMA foreign_keys=OFF;
      DROP TABLE huespedes;
      CREATE TABLE huespedes (
        id INTEGER PRIMARY KEY, nombres TEXT NOT NULL, documento TEXT NOT NULL UNIQUE,
        procedencia TEXT, contacto TEXT
      );
      INSERT INTO huespedes VALUES (33,'Alicia Flores','09123456','Arequipa','912345678');
      ALTER TABLE reservas DROP COLUMN tarifa;
      INSERT INTO reservas (id,huesped_id,habitacion_id,entrada,salida)
        VALUES (71,33,1,'2040-03-10','2040-03-12');
    `);
  } finally {
    anterior.close();
  }

  db = openDb(archivo);
  entorno = await crearEntornoPrueba(db);
  const token = entorno.tk.rec;
  const consulta = await entorno.call('GET', 'huespedes?documento=09123456', null, token);
  assert.equal(consulta.s, 200);
  assert.deepEqual(consulta.d, [{
    id: 33, nombres: 'Alicia Flores', documento: '09123456',
    procedencia: 'Arequipa', contacto: '912345678', apellidos: null, tipo_documento: null,
  }]);
  const historial = await entorno.call('GET', 'huespedes/33/historial', null, token);
  assert.equal(historial.s, 200);
  assert.equal(historial.d[0].id, 71);
  assert.equal(historial.d[0].huesped_id, 33);
  const reserva = await entorno.call('GET', 'reservas/71', null, token);
  assert.equal(reserva.d.tarifa, 60);
  assert.equal((await entorno.call('PUT', 'habitaciones/1', { precio: 45 }, token)).s, 200);
  assert.equal((await entorno.call('GET', 'reservas/71', null, token)).d.total, 120);
  const duplicado = await entorno.call('POST', 'huespedes', {
    nombres: 'Alicia Flores', tipo_documento: 'dni', documento: '09123456',
  }, token);
  assert.equal(duplicado.s, 409);
});
