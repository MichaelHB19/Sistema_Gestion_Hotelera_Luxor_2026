import { $, api, esAdmin, esc, initMediosPagoSelector, initTagInput, msg, opcionesMonedaHtml, state } from './api.js';
import { renderTablero } from './views/tablero.js';
import { renderHuespedes } from './views/huespedes.js';
import { renderHabitaciones } from './views/habitaciones.js';
import { renderReservas } from './views/reservas.js';
import { renderPagos } from './views/pagos.js';
import { renderReportes } from './views/reportes.js';
import { renderUsuarios } from './views/usuarios.js';
import { renderConfiguracion } from './views/configuracion.js';

const ROLES = { administrador: 'Administrador', recepcionista: 'Recepcionista' };

const obtenerVistas = () => ({
  Tablero: renderTablero,
  Huéspedes: renderHuespedes,
  Habitaciones: renderHabitaciones,
  Reservas: renderReservas,
  Pagos: renderPagos,
  Reportes: renderReportes,
  Usuarios: renderUsuarios,
  ...(esAdmin() ? { Configuración: renderConfiguracion } : {}),
});

const slug = nombre => nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const vistaDesdeHash = () => Object.keys(obtenerVistas()).find(n => '#' + slug(n) === location.hash);

function aplicarIdentidad() {
  const nombre = state.config.hotel_nombre || 'Sistema Hotelero';
  const sub = state.config.hotel_subtitulo || 'PMS · Gestión Hotelera';
  $('#nav-hotel-nombre').textContent = nombre;
  $('#nav-hotel-nombre').dataset.subtitulo = sub;
  $('#login-titulo').textContent = `${nombre} PMS`;
  $('#login-subtitulo').textContent = sub;
  $('#pago-monto-label').textContent = `Monto a pagar (${state.config.moneda || 'S/'})`;
  if (!state.token) document.title = `${nombre} PMS`;
}

async function abrirVista(nombre, { enfocar = false } = {}) {
  const vistas = obtenerVistas();
  const destino = vistas[nombre] ? nombre : 'Tablero';
  document.querySelectorAll('#menu a').forEach(a => {
    const activa = a.textContent === destino;
    a.classList.toggle('on', activa);
    if (activa) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (location.hash !== '#' + slug(destino)) history.replaceState(null, '', '#' + slug(destino));
  document.title = `${destino} · ${state.config.hotel_nombre || 'PMS'}`;
  const contenedor = document.createElement('div');
  $('#main').replaceChildren(contenedor);
  await vistas[destino](contenedor);
  if (enfocar) $('#main').focus();
}

state.onRefresh = () => abrirVista(document.querySelector('#menu a.on')?.textContent ?? 'Tablero');
state.onConfigUpdated = nuevaCfg => {
  state.config = nuevaCfg;
  aplicarIdentidad();
  state.onRefresh();
};

function logout(silencioso = false) {
  if (!silencioso && state.token) {
    fetch('/api/logout', { method: 'POST', headers: { authorization: 'Bearer ' + state.token } });
  }
  localStorage.clear();
  state.token = null;
  state.rol = null;
  aplicarIdentidad();
  history.replaceState(null, '', location.pathname);
  $('#app').classList.add('hide');
  $('#setup').classList.add('hide');
  $('#login').classList.remove('hide');
  $('#u').focus();
}

state.onUnauthorized = () => {
  const habiaSesion = Boolean(state.token);
  logout(true);
  if (habiaSesion) msg('Tu sesión terminó. Vuelve a ingresar para continuar.', false);
};

function entrar() {
  $('#setup').classList.add('hide');
  $('#login').classList.add('hide');
  $('#app').classList.remove('hide');
  const nombres = Object.keys(obtenerVistas());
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

let obtenerSetupTipos = () => [];
let obtenerSetupOrigenes = () => [];
let obtenerSetupMedios = () => [];

$('#form-setup').addEventListener('submit', async e => {
  e.preventDefault();
  let medios;
  try {
    medios = obtenerSetupMedios();
  } catch (err) {
    msg(err.message, false);
    return;
  }
  const tiposHab = obtenerSetupTipos();
  const origenes = obtenerSetupOrigenes();

  const payload = {
    hotel_nombre: $('#setup-hotel-nombre').value.trim(),
    hotel_subtitulo: $('#setup-hotel-subtitulo').value.trim(),
    moneda: $('#setup-moneda').value,
    admin_nombre: $('#setup-admin-nombre').value.trim(),
    admin_usuario: $('#setup-admin-usuario').value.trim(),
    admin_password: $('#setup-admin-password').value,
    tipos_habitacion: tiposHab,
    origenes_reserva: origenes,
    medios_pago: medios,
  };

  const cfg = await api('POST', 'config/inicial', payload);
  state.config = cfg;
  aplicarIdentidad();
  msg('Hotel configurado correctamente. Inicia sesión con tu cuenta de administrador.');
  $('#setup').classList.add('hide');
  $('#login').classList.remove('hide');
  $('#u').value = payload.admin_usuario;
  $('#p').focus();
});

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

async function iniciar() {
  try {
    state.config = await api('GET', 'config/publica');
  } catch {
    // Mantiene valores por defecto si aún no responde
  }
  aplicarIdentidad();

  if (!state.config.configurado) {
    localStorage.clear();
    state.token = null;
    state.rol = null;
    $('#setup-moneda').innerHTML = opcionesMonedaHtml('S/');
    obtenerSetupTipos = initTagInput($('#setup-tipos-hab-box'), ['simple', 'matrimonial', 'doble', 'triple', 'suite'], 'Ej. bungalow + Enter');
    obtenerSetupOrigenes = initTagInput($('#setup-origenes-box'), ['directo', 'booking', 'airbnb'], 'Ej. expedia + Enter');
    obtenerSetupMedios = initMediosPagoSelector($('#setup-medios-box'), [{ id: 'efectivo', nombre: 'Efectivo', requiere_detalle: false }]);
    $('#setup').classList.remove('hide');
    $('#setup-hotel-nombre').focus();
    return;
  }

  if (state.token) entrar();
  else {
    $('#login').classList.remove('hide');
    $('#u').focus();
  }
}

iniciar();