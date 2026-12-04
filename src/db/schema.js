import { tx } from './connection.js';

const HUESPEDES = `(
  id INTEGER PRIMARY KEY, nombres TEXT NOT NULL, documento TEXT NOT NULL COLLATE NOCASE,
  procedencia TEXT, contacto TEXT, apellidos TEXT,
  tipo_documento TEXT CHECK (tipo_documento IN ('dni','pasaporte','carne_extranjeria')),
  UNIQUE (tipo_documento, documento)
)`;

function migrarIdentificacionHuespedes(db) {
  const tipo = db.prepare("SELECT 1 FROM pragma_table_info('huespedes') WHERE name='tipo_documento'");
  if (tipo.get()) return;

  db.exec('PRAGMA foreign_keys = OFF');
  try {
    tx(db, () => {
      if (tipo.get()) return;
      db.exec(`
        CREATE TABLE huespedes_migracion ${HUESPEDES};
        INSERT INTO huespedes_migracion (id,nombres,documento,procedencia,contacto)
          SELECT id,nombres,documento,procedencia,contacto FROM huespedes;
        DROP TABLE huespedes;
        ALTER TABLE huespedes_migracion RENAME TO huespedes;
      `);
      if (db.prepare('PRAGMA foreign_key_check').get()) {
        throw new Error('La migración de huéspedes no conserva las referencias');
      }
    });
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
}

function migrarResponsablePagos(db) {
  const responsable = db.prepare("SELECT 1 FROM pragma_table_info('pagos') WHERE name='registrado_por'");
  if (responsable.get()) return;
  tx(db, () => {
    if (!responsable.get()) db.exec('ALTER TABLE pagos ADD COLUMN registrado_por TEXT');
  });
}

export function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, usuario TEXT NOT NULL UNIQUE,
      hash TEXT NOT NULL, rol TEXT NOT NULL CHECK (rol IN ('administrador','recepcionista')));
    CREATE TABLE IF NOT EXISTS huespedes ${HUESPEDES};
    CREATE TABLE IF NOT EXISTS habitaciones (
      id INTEGER PRIMARY KEY, numero TEXT NOT NULL UNIQUE,
      tipo TEXT NOT NULL CHECK (tipo IN ('matrimonial','doble','triple','familiar')),
      precio REAL NOT NULL CHECK (precio > 0),
      estado TEXT NOT NULL DEFAULT 'Disponible'
        CHECK (estado IN ('Disponible','Reservada','Ocupada','Mantenimiento')));
    CREATE TABLE IF NOT EXISTS reservas (
      id INTEGER PRIMARY KEY,
      huesped_id INTEGER NOT NULL REFERENCES huespedes(id),
      habitacion_id INTEGER NOT NULL REFERENCES habitaciones(id),
      entrada TEXT NOT NULL, salida TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Pendiente'
        CHECK (estado IN ('Pendiente','Confirmada','Cancelada','Concluida')),
      origen TEXT NOT NULL DEFAULT 'directo',
      num_huespedes INTEGER NOT NULL DEFAULT 1 CHECK (num_huespedes > 0),
      tipo_estadia TEXT NOT NULL DEFAULT 'noche' CHECK (tipo_estadia IN ('noche','horas')),
      tarifa REAL CHECK (tarifa > 0),
      comision REAL NOT NULL DEFAULT 0,
      creado TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS checkins (
      id INTEGER PRIMARY KEY, reserva_id INTEGER NOT NULL UNIQUE REFERENCES reservas(id),
      entrada_real TEXT NOT NULL, salida_real TEXT);
    CREATE TABLE IF NOT EXISTS pagos (
      id INTEGER PRIMARY KEY, reserva_id INTEGER NOT NULL REFERENCES reservas(id),
      monto REAL NOT NULL CHECK (monto > 0),
      medio TEXT NOT NULL CHECK (medio IN ('efectivo','transferencia','yape')),
      banco TEXT, fecha_operacion TEXT, nro_operacion TEXT,
      creado TEXT NOT NULL DEFAULT (datetime('now')),
      registrado_por TEXT);
    CREATE TABLE IF NOT EXISTS bitacora (
      id INTEGER PRIMARY KEY, usuario TEXT, accion TEXT, detalle TEXT,
      fecha TEXT NOT NULL DEFAULT (datetime('now')));
    -- RNF-0003: búsqueda/historial de huésped en <= 2 s
    CREATE INDEX IF NOT EXISTS ix_reservas_huesped ON reservas(huesped_id, entrada);
    CREATE INDEX IF NOT EXISTS ix_reservas_hab ON reservas(habitacion_id, estado, entrada, salida);
    CREATE INDEX IF NOT EXISTS ix_pagos_reserva ON pagos(reserva_id);
  `);
  migrarIdentificacionHuespedes(db);
  const apellidos = db.prepare("SELECT 1 FROM pragma_table_info('huespedes') WHERE name='apellidos'");
  if (!apellidos.get()) {
    tx(db, () => {
      if (!apellidos.get()) db.exec('ALTER TABLE huespedes ADD COLUMN apellidos TEXT');
    });
  }
  migrarResponsablePagos(db);
  const tarifa = db.prepare("SELECT 1 FROM pragma_table_info('reservas') WHERE name='tarifa'");
  if (!tarifa.get()) {
    tx(db, () => {
      if (tarifa.get()) return;
      db.exec(`ALTER TABLE reservas ADD COLUMN tarifa REAL CHECK (tarifa > 0);
        UPDATE reservas SET tarifa=(SELECT precio FROM habitaciones WHERE id=reservas.habitacion_id)`);
    });
  }
}
