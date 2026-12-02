import { $, api, state } from './api.js';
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

async function abrirVista(nombre) {
  document.querySelectorAll('#menu a').forEach(a => a.classList.toggle('on', a.textContent === nombre));
  const contenedor = document.createElement('div');
  $('#main').replaceChildren(contenedor);
  await VISTAS[nombre](contenedor);
}

state.onRefresh = () => abrirVista(document.querySelector('#menu a.on').textContent);

function logout(silencioso = false) {
  if (!silencioso && state.token) {
    fetch('/api/logout', { method: 'POST', headers: { authorization: 'Bearer ' + state.token } });
  }
  localStorage.clear();
  state.token = null;
  state.rol = null;
  $('#app').classList.add('hide');
  $('#login').classList.remove('hide');
}

state.onUnauthorized = () => logout(true);

function entrar() {
  $('#login').classList.add('hide');
  $('#app').classList.remove('hide');
  const nombres = Object.keys(VISTAS);
  $('#menu').innerHTML = nombres.map(n => `<a>${n}</a>`).join('');
  $('#menu').onclick = e => { if (e.target.tagName === 'A') abrirVista(e.target.textContent); };
  abrirVista('Tablero');
}

$('#go').addEventListener('click', async () => {
  const r = await api('POST', 'login', { usuario: $('#u').value, password: $('#p').value });
  state.token = localStorage.t = r.token;
  state.rol = localStorage.r = r.rol;
  entrar();
});

$('#out').addEventListener('click', () => logout());

if (state.token) entrar();
