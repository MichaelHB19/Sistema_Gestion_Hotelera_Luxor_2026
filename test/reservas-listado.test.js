import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, seed } from '../src/db.js';
import { createServices } from '../src/services.js';

function preparar(t) {
  const db = openDb(':memory:');
  t.after(() => db.close());
  seed(db);
  const servicios = createServices(db);
  const usuario = { id: 2, usuario: 'recepcion', rol: 'recepcionista' };
  const huesped = servicios.huespedes.crear({ nombres: 'Prueba de listado', documento: 'LISTADO-01', tipo_documento: 'pasaporte' }, usuario);
  const reservar = datos => servicios.reservas.crear({
    huesped_id: huesped.id, habitacion_id: 1,
    entrada: '2040-01-10', salida: '2040-01-12', ...datos,
  }, usuario);
  return { db, servicios, usuario, reservar };
}

test('listado vacío sin reservas', t => {
  const { servicios } = preparar(t);
  assert.deepEqual(servicios.reservas.listar(), []);
});

test('listado conserva importes, suma de abonos y estadía por horas', t => {
  const { db, servicios, usuario, reservar } = preparar(t);
  db.prepare('UPDATE habitaciones SET precio=80 WHERE id=2').run();
  const primera = reservar();
  servicios.pagos.registrar(primera.id, { monto: 20, medio: 'efectivo' }, usuario);
  servicios.pagos.registrar(primera.id, { monto: 30, medio: 'efectivo' }, usuario);
  const horas = reservar({ habitacion_id: 2, entrada: '2040-01-20', salida: '2040-01-20', tipo_estadia: 'horas' });
  const sinPagos = reservar({ entrada: '2040-01-25', salida: '2040-01-27' });
  const listado = servicios.reservas.listar();
  assert.deepEqual(listado, [sinPagos, horas, servicios.reservas.obtener(primera.id)]);
  assert.deepEqual(listado.map(r => [r.total, r.pagado, r.saldo]), [[120, 0, 120], [80, 0, 80], [120, 50, 70]]);
  assert.equal(listado.some(r => Object.hasOwn(r, 'precio_habitacion')), false);
});

test('listado conserva el filtro de estado y el orden de entrada', t => {
  const { servicios, usuario, reservar } = preparar(t);
  const posterior = reservar({ entrada: '2040-01-20', salida: '2040-01-22' });
  const anterior = reservar({ entrada: '2040-01-01', salida: '2040-01-03' });
  const pendiente = reservar();
  for (const r of [posterior, anterior]) servicios.reservas.confirmar(r.id, usuario);
  assert.deepEqual(servicios.reservas.listar().map(r => r.id), [posterior.id, pendiente.id, anterior.id]);
  assert.deepEqual(servicios.reservas.listar({ estado: 'Confirmada' }).map(r => r.id), [anterior.id, posterior.id]);
  assert.deepEqual(servicios.reservas.listar({ estado: 'Cancelada' }), []);
});

test('listado resuelve doce reservas con una sola consulta', t => {
  const { db, servicios, reservar } = preparar(t);
  for (let i = 0; i < 12; i++) {
    const dia = String(1 + i * 2).padStart(2, '0');
    const salida = String(2 + i * 2).padStart(2, '0');
    reservar({ entrada: `2040-02-${dia}`, salida: `2040-02-${salida}` });
  }
  const prepararConsulta = db.prepare.bind(db);
  let consultas = 0;
  db.prepare = (...args) => { consultas++; return prepararConsulta(...args); };
  try {
    assert.equal(servicios.reservas.listar().length, 12);
    assert.equal(consultas, 1, 'El listado debe evitar consultas adicionales por cada reserva');
    assert.equal(servicios.reservas.listar({ desde: '2040-02-05', hasta: '2040-02-09', criterio: 'listado' }).length, 3);
    assert.equal(consultas, 2, 'El listado filtrado también debe usar una sola consulta');
  } finally {
    db.prepare = prepararConsulta;
  }
});
