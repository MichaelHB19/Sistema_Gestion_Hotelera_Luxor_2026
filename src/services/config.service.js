import { tx, hashPassword } from '../db/connection.js';
import { CONFIG_POR_DEFECTO } from '../db/schema.js';
import { bad, conflict } from '../errors.js';
import { req } from './helpers.js';

const parseJson = (texto, respaldo) => {
  try {
    return JSON.parse(texto);
  } catch {
    return respaldo;
  }
};

export function createConfigService(db, { get, all, log }) {
  const leerMapa = () => {
    const filas = all('SELECT clave, valor FROM configuracion');
    const mapa = { ...CONFIG_POR_DEFECTO };
    for (const f of filas) mapa[f.clave] = f.valor;
    return mapa;
  };

  const construirConfig = () => {
    const m = leerMapa();
    const totalUsuarios = get('SELECT COUNT(*) c FROM usuarios').c;
    return {
      configurado: m.configurado === '1' && totalUsuarios > 0,
      hotel_nombre: m.hotel_nombre,
      hotel_subtitulo: m.hotel_subtitulo,
      moneda: m.moneda,
      tipos_habitacion: parseJson(m.tipos_habitacion, []),
      medios_pago: parseJson(m.medios_pago, []),
      tipos_documento: parseJson(m.tipos_documento, []),
      origenes_reserva: parseJson(m.origenes_reserva, []),
    };
  };

  const guardarClave = (clave, valor) => {
    db.prepare('INSERT OR REPLACE INTO configuracion (clave, valor) VALUES (?, ?)').run(clave, valor);
  };

  const normalizarCatalogos = (d, actual) => {
    const resultado = {};

    if (d.hotel_nombre !== undefined) {
      const nombre = String(d.hotel_nombre).trim();
      if (!nombre) throw bad('El nombre del hotel es obligatorio');
      resultado.hotel_nombre = nombre;
    }

    if (d.hotel_subtitulo !== undefined) {
      resultado.hotel_subtitulo = String(d.hotel_subtitulo).trim() || 'PMS · Gestión Hotelera';
    }

    if (d.moneda !== undefined) {
      const moneda = String(d.moneda).trim();
      if (!moneda || moneda.length > 6) throw bad('Símbolo de moneda inválido');
      resultado.moneda = moneda;
    }

    if (d.tipos_habitacion !== undefined) {
      if (!Array.isArray(d.tipos_habitacion) || !d.tipos_habitacion.length) {
        throw bad('Debe registrar al menos un tipo de habitación');
      }
      const limpios = [...new Set(d.tipos_habitacion.map(t => String(t).trim().toLowerCase()).filter(Boolean))];
      if (!limpios.length) throw bad('Los tipos de habitación no pueden estar vacíos');
      resultado.tipos_habitacion = JSON.stringify(limpios);
    }

    if (d.medios_pago !== undefined) {
      if (!Array.isArray(d.medios_pago) || !d.medios_pago.length) {
        throw bad('Debe registrar al menos un medio de pago');
      }
      const limpios = d.medios_pago.map(m => {
        const nombre = String(m?.nombre ?? '').trim();
        const id = String(m?.id ?? nombre).trim().toLowerCase().replace(/\s+/g, '_');
        if (!id || !nombre) throw bad('Cada medio de pago requiere un nombre válido');
        return {
          id,
          nombre,
          requiere_detalle: Boolean(m?.requiere_detalle),
          titular: String(m?.titular ?? '').trim(),
          cuenta: String(m?.cuenta ?? '').trim(),
        };
      });
      resultado.medios_pago = JSON.stringify(limpios);
    }

    if (d.tipos_documento !== undefined) {
      if (!Array.isArray(d.tipos_documento) || !d.tipos_documento.length) {
        throw bad('Debe registrar al menos un tipo de documento');
      }
      const limpios = d.tipos_documento.map(t => {
        const nombre = String(t?.nombre ?? '').trim();
        const id = String(t?.id ?? nombre).trim().toLowerCase().replace(/\s+/g, '_');
        const patron = String(t?.patron ?? '^[A-Za-z0-9-]+$').trim();
        const ayuda = String(t?.ayuda ?? '').trim();
        if (!id || !nombre) throw bad('Cada tipo de documento requiere un nombre válido');
        try {
          new RegExp(patron);
        } catch {
          throw bad(`Patrón de validación inválido para ${nombre}`);
        }
        return { id, nombre, patron, ayuda };
      });
      resultado.tipos_documento = JSON.stringify(limpios);
    }

    if (d.origenes_reserva !== undefined) {
      if (!Array.isArray(d.origenes_reserva) || !d.origenes_reserva.length) {
        throw bad('Debe registrar al menos un origen de reserva');
      }
      const limpios = [...new Set(d.origenes_reserva.map(o => String(o).trim().toLowerCase()).filter(Boolean))];
      resultado.origenes_reserva = JSON.stringify(limpios);
    }

    return resultado;
  };

  return {
    obtener: construirConfig,
    obtenerPublica: construirConfig,

    inicializar(d) {
      const actual = construirConfig();
      if (actual.configurado) {
        throw conflict('El sistema ya fue configurado inicialmente');
      }
      req(d, 'hotel_nombre', 'admin_nombre', 'admin_usuario', 'admin_password');
      const usuario = String(d.admin_usuario).trim();
      const nombreAdmin = String(d.admin_nombre).trim();
      const pass = String(d.admin_password);
      if (pass.length < 8) throw bad('La contraseña del administrador debe tener al menos 8 caracteres');

      const cambios = normalizarCatalogos({
        hotel_nombre: d.hotel_nombre,
        hotel_subtitulo: d.hotel_subtitulo,
        moneda: d.moneda ?? 'S/',
        tipos_habitacion: d.tipos_habitacion,
        medios_pago: d.medios_pago,
        tipos_documento: d.tipos_documento,
        origenes_reserva: d.origenes_reserva,
      }, actual);

      tx(db, () => {
        for (const [k, v] of Object.entries(cambios)) guardarClave(k, v);
        guardarClave('configurado', '1');

        db.prepare('INSERT INTO usuarios (nombre,usuario,hash,rol) VALUES (?,?,?,?)')
          .run(nombreAdmin, usuario, hashPassword(pass), 'administrador');

        if (Array.isArray(d.habitaciones) && d.habitaciones.length) {
          const insHab = db.prepare('INSERT INTO habitaciones (numero,tipo,precio) VALUES (?,?,?)');
          for (const h of d.habitaciones) {
            const num = String(h?.numero ?? '').trim();
            const tipo = String(h?.tipo ?? '').trim().toLowerCase();
            const precio = Number(h?.precio);
            if (!num || !tipo || !(precio > 0)) {
              throw bad('Datos inválidos en las habitaciones iniciales');
            }
            insHab.run(num, tipo, precio);
          }
        }

        log(usuario, 'sistema.inicializar', cambios.hotel_nombre);
      });

      return construirConfig();
    },

    actualizar(d, u) {
      if (!d || typeof d !== 'object' || Array.isArray(d)) throw bad('Datos de configuración inválidos');
      const actual = construirConfig();
      const cambios = normalizarCatalogos(d, actual);
      tx(db, () => {
        for (const [k, v] of Object.entries(cambios)) guardarClave(k, v);
        log(u.usuario, 'config.actualizar', Object.keys(cambios).join(','));
      });
      return construirConfig();
    },
  };
}