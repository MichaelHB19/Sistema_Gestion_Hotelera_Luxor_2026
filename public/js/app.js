import { $, api, esc, msg, state } from './api.js';
import { renderTablero } from './views/tablero.js';
import { renderHuespedes } from './views/huespedes.js';
import { renderHabitaciones } from './views/habitaciones.js';
import { renderReservas } from './views/reservas.js';
import { renderPagos } from './views/pagos.js';
import { renderReportes } from './views/reportes.js';
import { renderUsuarios } from './views/usuarios.js';

const VISTAS = {
  Tablero: renderTablero,
  Huéspedes: renderHuespedes,
  Habitaciones: renderHabitaciones,
  Reservas: renderReservas,
  Pagos: renderPagos,
  Reportes: renderReportes,
  Usuarios: renderUsuarios,
};
const ROLES = { administrador: 'Administrador', recepcionista: 'Recepcionista' };

// Cada vista tiene su propia dirección (#reservas) para recargar o volver sin perder el lugar.
const slug = nombre => nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const vistaDesdeHash = () => Object.keys(VISTAS).find(n => '#' + slug(n) === location.hash);

async function abrirVista(nombre, { enfocar = false } = {}) {
  document.querySelectorAll('#menu a').forEach(a => {
    const activa = a.textContent === nombre;
    a.classList.toggle('on', activa);
    if (activa) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (location.hash !== '#' + slug(nombre)) history.replaceState(null, '', '#' + slug(nombre));
  document.title = `${nombre} · Luxor PMS`;
  const contenedor = document.createElement('div');
  $('#main').replaceChildren(contenedor);
  await VISTAS[nombre](contenedor);
  if (enfocar) $('#main').focus();
}

state.onRefresh = () => abrirVista(document.querySelector('#menu a.on').textContent);

function logout(silencioso = false) {
  if (!silencioso && state.token) {
    fetch('/api/logout', { method: 'POST', headers: { authorization: 'Bearer ' + state.token } });
  }
  localStorage.clear();
  state.token = null;
  state.rol = null;
  document.title = 'Luxor PMS';
  history.replaceState(null, '', location.pathname);
  $('#app').classList.add('hide');
  $('#login').classList.remove('hide');
  $('#u').focus();
}

state.onUnauthorized = () => {
  const habiaSesion = Boolean(state.token);
  logout(true);
  if (habiaSesion) msg('Tu sesión terminó. Vuelve a ingresar para continuar.', false);
};

function entrar() {
  $('#login').classList.add('hide');
  $('#app').classList.remove('hide');
  const nombres = Object.keys(VISTAS);
  $('#menu').innerHTML = nombres.map(n => `<a href="#${slug(n)}">${n}</a>`).join('');
  $('#menu').onclick = e => {
    const enlace = e.target.closest('a');
    if (!enlace) return;
    e.preventDefault();
    abrirVista(enlace.textContent, { enfocar: e.detail === 0 });
  };
  $('#sesion').innerHTML = localStorage.n
    ? `<span class="sesion-nombre">${esc(localStorage.n)}</span><span class="sesion-rol">${esc(ROLES[state.rol] ?? state.rol)}</span>`
    : `<span class="sesion-rol">${esc(ROLES[state.rol] ?? state.rol)}</span>`;
  abrirVista(vistaDesdeHash() ?? 'Tablero');
}

$('#login').addEventListener('submit', async e => {
  e.preventDefault();
  const usuario = $('#u').value.trim();
  const password = $('#p').value;
  if (!usuario || !password) {
    msg('Ingresa tu usuario y tu contraseña', false);
    (usuario ? $('#p') : $('#u')).focus();
    return;
  }
  const r = await api('POST', 'login', { usuario, password });
  state.token = localStorage.t = r.token;
  state.rol = localStorage.r = r.rol;
  localStorage.n = r.nombre ?? '';
  $('#p').value = '';
  entrar();
});

$('#out').addEventListener('click', e => {
  e.preventDefault();
  logout();
});

document.querySelector('.skip-link').addEventListener('click', e => {
  e.preventDefault();
  $('#main').focus();
});

window.addEventListener('hashchange', () => {
  const nombre = vistaDesdeHash();
  if (state.token && nombre) abrirVista(nombre);
});

if (state.token) entrar();
else $('#u').focus();
