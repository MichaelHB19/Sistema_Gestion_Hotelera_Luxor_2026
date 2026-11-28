export function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, usuario TEXT NOT NULL UNIQUE,
      hash TEXT NOT NULL, rol TEXT NOT NULL CHECK (rol IN ('administrador','recepcionista')));
    CREATE TABLE IF NOT EXISTS huespedes (
      id INTEGER PRIMARY KEY, nombres TEXT NOT NULL, documento TEXT NOT NULL UNIQUE,
      procedencia TEXT, contacto TEXT);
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
      creado TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS bitacora (
      id INTEGER PRIMARY KEY, usuario TEXT, accion TEXT, detalle TEXT,
      fecha TEXT NOT NULL DEFAULT (datetime('now')));
    -- RNF-0003: búsqueda/historial de huésped en <= 2 s
    CREATE INDEX IF NOT EXISTS ix_reservas_huesped ON reservas(huesped_id, entrada);
    CREATE INDEX IF NOT EXISTS ix_reservas_hab ON reservas(habitacion_id, estado, entrada, salida);
    CREATE INDEX IF NOT EXISTS ix_pagos_reserva ON pagos(reserva_id);
  `);
}