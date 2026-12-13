import { tx } from './connection.js';

export const CONFIG_POR_DEFECTO = {
  configurado: '0',
  hotel_nombre: 'Mi Hotel',
  hotel_subtitulo: 'PMS · Gestión Hotelera',
  moneda: 'S/',
  tipos_habitacion: JSON.stringify(['matrimonial', 'doble', 'triple', 'familiar']),
  medios_pago: JSON.stringify([
    { id: 'efectivo', nombre: 'Efectivo', requiere_detalle: false },
    { id: 'transferencia', nombre: 'Transferencia', requiere_detalle: true },
    { id: 'yape', nombre: 'Yape', requiere_detalle: true },
  ]),
  tipos_documento: JSON.stringify([
    { id: 'dni', nombre: 'DNI', patron: '^\\d{8}$', ayuda: '8 dígitos numéricos' },
    { id: 'pasaporte', nombre: 'Pasaporte', patron: '^[A-Za-z0-9-]+$', ayuda: 'Letras, números y guiones' },
    { id: 'carne_extranjeria', nombre: 'Carné de extranjería', patron: '^[A-Za-z0-9-]+$', ayuda: 'Letras, números y guiones' },
  ]),
  origenes_reserva: JSON.stringify(['directo', 'booking', 'airbnb']),
};

const HUESPEDES = `(
  id INTEGER PRIMARY KEY, nombres TEXT NOT NULL, documento TEXT NOT NULL COLLATE NOCASE,
  procedencia TEXT, contacto TEXT, apellidos TEXT,
  tipo_documento TEXT,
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
    CREATE TABLE IF NOT EXISTS configuracion (
      clave TEXT PRIMARY KEY,
      valor TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, usuario TEXT NOT NULL UNIQUE,
      hash TEXT NOT NULL, rol TEXT NOT NULL CHECK (rol IN ('administrador','recepcionista')));
    CREATE TABLE IF NOT EXISTS huespedes ${HUESPEDES};
    CREATE TABLE IF NOT EXISTS habitaciones (
      id INTEGER PRIMARY KEY, numero TEXT NOT NULL UNIQUE,
      tipo TEXT NOT NULL,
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
      medio TEXT NOT NULL,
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

  const insConfig = db.prepare('INSERT OR IGNORE INTO configuracion (clave, valor) VALUES (?, ?)');
  for (const [clave, valor] of Object.entries(CONFIG_POR_DEFECTO)) {
    insConfig.run(clave, valor);
  }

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
  const cargo = db.prepare("SELECT 1 FROM pragma_table_info('usuarios') WHERE name='cargo'");
  if (!cargo.get()) {
    tx(db, () => {
      if (!cargo.get()) db.exec('ALTER TABLE usuarios ADD COLUMN cargo TEXT');
    });
  }
}