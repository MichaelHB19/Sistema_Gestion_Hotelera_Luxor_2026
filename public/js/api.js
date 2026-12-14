export const $ = s => document.querySelector(s);

export const state = {
  token: localStorage.t || null,
  rol: localStorage.r || null,
  config: {
    configurado: false,
    hotel_nombre: 'Sistema Hotelero',
    hotel_subtitulo: 'PMS · Gestión Hotelera',
    moneda: 'S/',
    tipos_habitacion: ['matrimonial', 'doble', 'triple', 'familiar'],
    medios_pago: [
      { id: 'efectivo', nombre: 'Efectivo', requiere_detalle: false },
      { id: 'transferencia', nombre: 'Transferencia', requiere_detalle: true },
      { id: 'yape', nombre: 'Yape', requiere_detalle: true },
    ],
    tipos_documento: [
      { id: 'dni', nombre: 'DNI', patron: '^\\d{8}$', ayuda: '8 dígitos numéricos' },
      { id: 'pasaporte', nombre: 'Pasaporte', patron: '^[A-Za-z0-9-]+$', ayuda: 'Letras, números y guiones' },
      { id: 'carne_extranjeria', nombre: 'Carné de extranjería', patron: '^[A-Za-z0-9-]+$', ayuda: 'Letras, números y guiones' },
    ],
    origenes_reserva: ['directo', 'booking', 'airbnb'],
  },
  onUnauthorized: null,
  onRefresh: null,
  onConfigUpdated: null,
};

export const esAdmin = () => state.rol === 'administrador';
export const esRecep = () => state.rol === 'recepcionista';
export const puedeOperar = () => state.rol === 'administrador' || state.rol === 'recepcionista';

export const MONEDAS = [
  ['Bs', 'Boliviano (Bs)'],
  ['₡', 'Colón costarricense (₡)'],
  ['C$', 'Córdoba nicaragüense (C$)'],
  ['$', 'Dólar estadounidense ($)'],
  ['€', 'Euro (€)'],
  ['₲', 'Guaraní paraguayo (₲)'],
  ['L', 'Lempira hondureño (L)'],
  ['£', 'Libra esterlina (£)'],
  ['ARS$', 'Peso argentino (ARS$)'],
  ['CLP$', 'Peso chileno (CLP$)'],
  ['COP$', 'Peso colombiano (COP$)'],
  ['MXN$', 'Peso mexicano (MXN$)'],
  ['UYU$', 'Peso uruguayo (UYU$)'],
  ['Q', 'Quetzal guatemalteco (Q)'],
  ['R$', 'Real brasileño (R$)'],
  ['S/', 'Sol peruano (S/)'],
];

export const opcionesMonedaHtml = actual => {
  const lista = MONEDAS.some(([simbolo]) => simbolo === actual)
    ? MONEDAS
    : [[actual, `${actual} (Actual)`], ...MONEDAS];
  return lista
    .map(([simbolo, etiqueta]) => `<option value="${esc(simbolo)}"${simbolo === actual ? ' selected' : ''}>${esc(etiqueta)}</option>`)
    .join('');
};

export function initTagInput(contenedor, iniciales = [], placeholder = 'Escribe y presiona Enter...') {
  let items = [...new Set(iniciales.map(x => String(x).trim().toLowerCase()).filter(Boolean))];
  contenedor.innerHTML = `
    <div class="tag-box" style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; padding:8px 10px; border:1px solid #cbd5e1; border-radius:7px; background:#fff; min-height:42px;">
      <div class="tag-list" style="display:flex; flex-wrap:wrap; gap:6px;"></div>
      <input type="text" class="tag-entry" placeholder="${esc(placeholder)}" style="border:none; outline:none; flex:1; min-width:160px; padding:2px 4px; font:inherit; background:transparent;">
    </div>`;

  const listaEl = contenedor.querySelector('.tag-list');
  const inputEl = contenedor.querySelector('.tag-entry');

  const dibujar = () => {
    listaEl.innerHTML = items.map((valor, idx) => `
      <span style="display:inline-flex; align-items:center; gap:6px; background:#eff6ff; color:#1e3a8a; border:1px solid #bfdbfe; border-radius:6px; padding:3px 8px; font-size:0.9rem; font-weight:500;">
        <span>${esc(valor)}</span>
        <button type="button" data-del-tag="${idx}" aria-label="Eliminar ${esc(valor)}" style="border:none; background:none; color:#1e40af; cursor:pointer; font-weight:700; padding:0 2px; line-height:1;">&times;</button>
      </span>`).join('');
  };

  const agregar = () => {
    const val = inputEl.value.trim().toLowerCase();
    if (val && !items.includes(val)) {
      items.push(val);
      dibujar();
    }
    inputEl.value = '';
  };

  inputEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      agregar();
    }
  });
  inputEl.addEventListener('blur', agregar);

  listaEl.addEventListener('click', e => {
    const btn = e.target.closest('[data-del-tag]');
    if (!btn) return;
    items.splice(Number(btn.dataset.delTag), 1);
    dibujar();
    inputEl.focus();
  });

  contenedor.querySelector('.tag-box').addEventListener('click', e => {
    if (e.target === e.currentTarget) inputEl.focus();
  });

  dibujar();
  return () => {
    agregar();
    return [...items];
  };
}

export const MEDIOS_PAGO_CATALOGO = [
  { id: 'efectivo', nombre: 'Efectivo', tipo: 'ninguno', requiere_detalle: false },
  { id: 'yape', nombre: 'Yape', tipo: 'telefono', etiquetaCuenta: 'Número de teléfono', placeholderCuenta: 'Ej. 987 654 321', requiere_detalle: true },
  { id: 'plin', nombre: 'Plin', tipo: 'telefono', etiquetaCuenta: 'Número de teléfono', placeholderCuenta: 'Ej. 987 654 321', requiere_detalle: true },
  { id: 'bcp', nombre: 'BCP', tipo: 'cuenta', etiquetaCuenta: 'Número de cuenta / CCI', placeholderCuenta: 'Ej. 215-12345678-0-99', requiere_detalle: true },
  { id: 'interbank', nombre: 'Interbank', tipo: 'cuenta', etiquetaCuenta: 'Número de cuenta / CCI', placeholderCuenta: 'Ej. 898-3001234567', requiere_detalle: true },
  { id: 'caja_arequipa', nombre: 'Caja Arequipa', tipo: 'cuenta', etiquetaCuenta: 'Número de cuenta / CCI', placeholderCuenta: 'Ej. 001-123-000123456', requiere_detalle: true },
];

export function initMediosPagoSelector(contenedor, activos = []) {
  const mapaActivos = new Map(activos.map(m => [m.id, m]));

  contenedor.innerHTML = `<div style="display:grid; gap:10px;">
    ${MEDIOS_PAGO_CATALOGO.map(item => {
      const guardado = mapaActivos.get(item.id);
      const checked = Boolean(guardado);
      const pideDatos = item.tipo !== 'ninguno';
      return `
        <div data-medio-card="${item.id}" style="border:1px solid ${checked ? '#93c5fd' : '#cbd5e1'}; background:${checked ? '#f8fafc' : '#fff'}; border-radius:8px; padding:10px 12px;">
          <label style="display:flex; align-items:center; gap:8px; font-weight:600; cursor:pointer; margin:0;">
            <input type="checkbox" data-medio-chk="${item.id}" ${checked ? 'checked' : ''}>
            <span>${esc(item.nombre)}</span>
          </label>
          ${pideDatos ? `
            <div data-medio-campos="${item.id}" class="${checked ? '' : 'hide'}" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:10px; margin-top:10px; padding-top:10px; border-top:1px dashed #cbd5e1;">
              <div class="field" style="margin:0;">
                <label style="font-size:0.85rem;">Nombre del titular (${esc(item.nombre)})</label>
                <input type="text" data-medio-titular="${item.id}" value="${esc(guardado?.titular ?? '')}" placeholder="Ej. Juan Pérez">
              </div>
              <div class="field" style="margin:0;">
                <label style="font-size:0.85rem;">${esc(item.etiquetaCuenta)}</label>
                <input type="text" data-medio-cuenta="${item.id}" value="${esc(guardado?.cuenta ?? '')}" placeholder="${esc(item.placeholderCuenta)}">
              </div>
            </div>` : ''}
        </div>`;
    }).join('')}
  </div>`;

  contenedor.addEventListener('change', e => {
    const chk = e.target.closest('[data-medio-chk]');
    if (!chk) return;
    const id = chk.dataset.medioChk;
    const card = contenedor.querySelector(`[data-medio-card="${id}"]`);
    const campos = contenedor.querySelector(`[data-medio-campos="${id}"]`);
    card.style.borderColor = chk.checked ? '#93c5fd' : '#cbd5e1';
    card.style.background = chk.checked ? '#f8fafc' : '#fff';
    if (campos) campos.classList.toggle('hide', !chk.checked);
  });

  return () => {
    const seleccionados = [];
    for (const item of MEDIOS_PAGO_CATALOGO) {
      const chk = contenedor.querySelector(`[data-medio-chk="${item.id}"]`);
      if (!chk?.checked) continue;
      const titular = contenedor.querySelector(`[data-medio-titular="${item.id}"]`)?.value.trim() ?? '';
      const cuenta = contenedor.querySelector(`[data-medio-cuenta="${item.id}"]`)?.value.trim() ?? '';
      if (item.tipo !== 'ninguno' && (!titular || !cuenta)) {
        throw new Error(`Completa el titular y ${item.etiquetaCuenta.toLowerCase()} para ${item.nombre}`);
      }
      seleccionados.push({
        id: item.id,
        nombre: item.nombre,
        requiere_detalle: item.requiere_detalle,
        titular,
        cuenta,
      });
    }
    return seleccionados;
  };
}

export const obtenerMapaDocumentos = () =>
  Object.fromEntries((state.config.tipos_documento ?? []).map(t => [t.id, t.nombre]));

export const obtenerMapaMedios = () =>
  Object.fromEntries((state.config.medios_pago ?? []).map(m => [m.id, m.nombre]));

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

export const money = n => `${state.config.moneda || 'S/'} ${Number(n ?? 0).toFixed(2)}`;

let ocultarMsg = null;
export function msg(t, ok = true) {
  const m = $('#msg');
  clearTimeout(ocultarMsg);
  m.setAttribute('role', ok ? 'status' : 'alert');
  m.setAttribute('aria-live', ok ? 'polite' : 'assertive');
  m.className = ok ? 'msg-ok' : 'msg-error';
  m.textContent = t;
  m.style.display = 'block';
  ocultarMsg = setTimeout(() => { m.style.display = 'none'; }, ok ? 3500 : 7000);
}

export async function api(m, p, b) {
  const boton = m !== 'GET' && document.activeElement?.tagName === 'BUTTON' ? document.activeElement : null;
  if (boton) {
    boton.disabled = true;
    boton.setAttribute('aria-busy', 'true');
  }
  try {
    let r;
    try {
      const headers = { 'content-type': 'application/json' };
      if (state.token) headers.authorization = 'Bearer ' + state.token;
      r = await fetch('/api/' + p, {
        method: m,
        headers,
        body: b ? JSON.stringify(b) : undefined,
      });
    } catch (error) {
      msg('No se pudo conectar con el servidor. Revisa la conexión e inténtalo de nuevo.', false);
      throw error;
    }
    const d = r.status === 204 ? null : await r.json();
    if (r.status === 401 && p !== 'login') {
      state.onUnauthorized?.();
      throw new Error('Sesión expirada');
    }
    if (!r.ok) {
      msg(d.error, false);
      throw new Error(d.error);
    }
    return d;
  } finally {
    if (boton) {
      boton.disabled = false;
      boton.removeAttribute('aria-busy');
    }
  }
}

export const table = (cols, rows) =>
  `<table><tr>${cols.map(c => `<th scope="col">${esc(c[0])}</th>`).join('')}</tr>${rows.map(r => `<tr>${cols.map(c => `<td>${c[1](r)}</td>`).join('')}</tr>`).join('')}</table>`;

export const form = campos => Object.fromEntries(campos.map(k => [k, $('#' + k).value]));