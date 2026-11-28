import { api, esRecep, money } from '../api.js';

export async function renderTablero(el) {
  const e = await api('GET', 'estadisticas');
  el.innerHTML = `<div class="card">
    <h2>Tablero ${!esRecep() ? '<span class="tag">Modo supervisión</span>' : ''}</h2>
    <div class="kpi">Ocupadas<b>${e.ocupadas}/${e.habitaciones}</b></div>
    <div class="kpi">Ocupación<b>${e.ocupacion}%</b></div>
    <div class="kpi">Entradas hoy<b>${e.entradas_hoy}</b></div>
    <div class="kpi">Dinero acumulado<b>${money(e.dinero_acumulado)}</b></div>
    <div class="kpi">Cuentas pendientes<b>${money(e.cuentas_pendientes)}</b></div>
  </div>`;
}