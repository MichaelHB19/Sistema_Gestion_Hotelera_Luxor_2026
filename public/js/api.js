export const $ = s => document.querySelector(s);

export const state = {
  token: localStorage.t || null,
  rol: localStorage.r || null,
  onUnauthorized: null,
  onRefresh: null,
};

export const esRecep = () => state.rol === 'recepcionista';

export const tiposDocumento = {
  dni: 'DNI',
  pasaporte: 'Pasaporte',
  carne_extranjeria: 'Carné de extranjería',
};

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

export const money = n => 'S/ ' + Number(n ?? 0).toFixed(2);

// Avisos: los de error permanecen más tiempo y se anuncian de inmediato a lectores de pantalla.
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

// Mientras una operación que modifica datos está en curso, el botón que la inició queda
// deshabilitado: evita registros duplicados por doble clic.
export async function api(m, p, b) {
  const boton = m !== 'GET' && document.activeElement?.tagName === 'BUTTON' ? document.activeElement : null;
  if (boton) {
    boton.disabled = true;
    boton.setAttribute('aria-busy', 'true');
  }
  try {
    let r;
    try {
      r = await fetch('/api/' + p, {
        method: m,
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + state.token },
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
