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

export function msg(t, ok = true) {
  const m = $('#msg');
  m.textContent = t;
  m.style.background = ok ? '#16a34a' : '#dc2626';
  m.style.display = 'block';
  setTimeout(() => { m.style.display = 'none'; }, 3500);
}

export async function api(m, p, b) {
  const r = await fetch('/api/' + p, {
    method: m,
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + state.token },
    body: b ? JSON.stringify(b) : undefined,
  });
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
}

export const table = (cols, rows) =>
  `<table><tr>${cols.map(c => `<th>${esc(c[0])}</th>`).join('')}</tr>${rows.map(r => `<tr>${cols.map(c => `<td>${c[1](r)}</td>`).join('')}</tr>`).join('')}</table>`;

export const form = campos => Object.fromEntries(campos.map(k => [k, $('#' + k).value]));
