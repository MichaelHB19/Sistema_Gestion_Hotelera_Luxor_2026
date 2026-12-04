import { bad, conflict, notFound } from '../errors.js';
import { tx } from '../db/connection.js';
import { DIA } from './helpers.js';

const TIPOS_DOCUMENTO = ['dni', 'pasaporte', 'carne_extranjeria'];
const ordenar = new Intl.Collator('es', { sensitivity: 'base' });
const normalizar = texto => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const validarApellidos = valor => valor == null || valor === '' ? null : validarNombres(valor);

function validarNombres(valor) {
  const nombres = typeof valor === 'string' ? valor.trim() : '';
  if (!/^\p{L}[\p{L}\p{M} ]*$/u.test(nombres)) {
    throw bad('Los nombres deben contener solo letras y espacios');
  }
  return nombres;
}

export function createHuespedesService(db, { get, all, log }) {
  const huespedes = {
    obtener(id) {
      const h = get('SELECT * FROM huespedes WHERE id=?', id);
      if (!h) throw notFound('Huésped no encontrado');
      return h;
    },
    consultar({ criterio = '', tipo_documento } = {}) {
      const consulta = normalizar(criterio.trim());
      if (!consulta && !tipo_documento) throw bad('Indica un nombre, apellido, documento o tipo de documento');
      return huespedes.listar({ tipo_documento }).filter(h =>
        normalizar(h.documento).startsWith(consulta) ||
        normalizar(`${h.nombres} ${h.apellidos ?? ''}`).includes(consulta),
      ).sort((a, b) =>
        ordenar.compare(a.apellidos ?? a.nombres, b.apellidos ?? b.nombres) ||
        ordenar.compare(a.nombres, b.nombres) || a.id - b.id,
      );
    },
    listar({ documento, tipo_documento } = {}) {
      const filtros = [];
      const valores = [];
      if (tipo_documento) {
        if (!TIPOS_DOCUMENTO.includes(tipo_documento)) throw bad('Tipo de documento inválido');
        filtros.push('tipo_documento=?');
        valores.push(tipo_documento);
      }
      if (documento) {
        filtros.push("documento LIKE ? ESCAPE '!'");
        valores.push(`${String(documento).replace(/[!%_]/g, '!$&')}%`);
      }
      const donde = filtros.length ? ` WHERE ${filtros.join(' AND ')}` : '';
      const limite = documento ? ' LIMIT 10' : '';
      return all(`SELECT * FROM huespedes${donde} ORDER BY nombres${limite}`, ...valores);
    },
    crear(d, u) {
      const tipo = d?.tipo_documento;
      if (!TIPOS_DOCUMENTO.includes(tipo)) throw bad('Selecciona un tipo de documento válido');
      const numero = typeof d.documento === 'string' ? d.documento.trim() : '';
      const formato = tipo === 'dni' ? /^\d{8}$/ : /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;
      if (!formato.test(numero)) {
        throw bad(tipo === 'dni' ? 'El DNI debe tener 8 dígitos' : 'Número de documento inválido');
      }
      const documento = numero.toUpperCase();
      const nombres = validarNombres(d.nombres);
      const apellidos = validarApellidos(d.apellidos);
      return tx(db, () => {
        const existente = get('SELECT 1 FROM huespedes WHERE documento=? AND (tipo_documento=? OR tipo_documento IS NULL)',
          documento, tipo);
        if (existente) throw conflict('Ya existe un huésped con ese documento');
        const r = db.prepare('INSERT INTO huespedes (nombres,documento,procedencia,contacto,tipo_documento,apellidos) VALUES (?,?,?,?,?,?)')
          .run(nombres, documento, d.procedencia ?? null, d.contacto ?? null, tipo, apellidos);
        log(u.usuario, 'huesped.crear', documento);
        return get('SELECT * FROM huespedes WHERE id=?', r.lastInsertRowid);
      });
    },
    editar(id, d, u) {
      const h = get('SELECT * FROM huespedes WHERE id=?', id);
      if (!h) throw notFound('Huésped no encontrado');
      if (!d || typeof d !== 'object' || Array.isArray(d)) throw bad('Datos del huésped inválidos');
      const n = { ...h, ...d };
      if (Object.hasOwn(d, 'nombres')) n.nombres = validarNombres(d.nombres);
      if (Object.hasOwn(d, 'apellidos')) n.apellidos = validarApellidos(n.apellidos);
      db.prepare('UPDATE huespedes SET nombres=?,procedencia=?,contacto=?,apellidos=? WHERE id=?')
        .run(n.nombres, n.procedencia, n.contacto, n.apellidos, id);
      log(u.usuario, 'huesped.editar', String(id));
      return get('SELECT * FROM huespedes WHERE id=?', id);
    },
    historial(id) { // Historial conservado 3 años (entrevista 2)
      const limite = new Date(Date.now() - 3 * 365 * DIA).toISOString().slice(0, 10);
      return all(
        'SELECT r.*, h.numero FROM reservas r JOIN habitaciones h ON h.id=r.habitacion_id WHERE r.huesped_id=? AND r.entrada>=? ORDER BY r.entrada DESC',
        id,
        limite,
      );
    },
  };
  return huespedes;
}
