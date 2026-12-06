import { api, esRecep, esc, money, table } from '../api.js';

const badgeEstadoHab = estado => {
  const clase = estado === 'Disponible'
    ? 'badge-disponible'
    : estado === 'Mantenimiento'
      ? 'badge-mantenimiento'
      : 'badge-ocupada';
  return `<span class="badge-status ${clase}">${esc(estado)}</span>`;
};

const badgeEstadoRes = estado => {
  const clase = {
    Pendiente: 'badge-pendiente',
    Confirmada: 'badge-confirmada',
    Concluida: 'badge-concluida',
    Cancelada: 'badge-cancelada',
  }[estado] ?? '';
  return `<span class="badge-status ${clase}">${esc(estado)}</span>`;
};

export async function renderTablero(el) {
  const [e, habitaciones, reservas, huespedes] = await Promise.all([
    api('GET', 'estadisticas'),
    api('GET', 'habitaciones'),
    api('GET', 'reservas'),
    api('GET', 'huespedes'),
  ]);

  const mapaHuespedes = new Map(
    huespedes.map(h => [h.id, h.apellidos ? `${h.nombres} ${h.apellidos}` : h.nombres])
  );
  const mapaHabitaciones = new Map(habitaciones.map(h => [h.id, h.numero]));

  const activas = reservas.filter(r => ['Pendiente', 'Confirmada'].includes(r.estado));
  const disponibles = habitaciones.filter(h => h.estado === 'Disponible').length;
  const mantenimiento = habitaciones.filter(h => h.estado === 'Mantenimiento').length;
  const pctOcupacion = Math.min(100, Math.max(0, Number(e.ocupacion || 0)));

  el.innerHTML = `
    <div class="page-header" style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
      <div>
        <h2>Tablero ${!esRecep() ? '<span class="tag">Modo supervisión</span>' : ''}</h2>
        <p>Resumen operativo en tiempo real de ocupación, disponibilidad e ingresos del hotel.</p>
      </div>
    </div>

    <div class="kpi-grid-5">
      <div class="kpi-card">
        <span class="kpi-label">Ocupadas</span>
        <strong class="kpi-value">${e.ocupadas}/${e.habitaciones}</strong>
        <span class="kpi-sub">${disponibles} libres · ${mantenimiento} mant.</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Ocupación</span>
        <strong class="kpi-value">${e.ocupacion}%</strong>
        <div class="bar-track"><div class="bar-fill" style="width:${pctOcupacion}%"></div></div>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Entradas hoy</span>
        <strong class="kpi-value">${e.entradas_hoy}</strong>
        <span class="kpi-sub">Check-ins programados</span>
      </div>
      <div class="kpi-card kpi-ok">
        <span class="kpi-label">Dinero acumulado</span>
        <strong class="kpi-value">${money(e.dinero_acumulado)}</strong>
        <span class="kpi-sub">Total recaudado</span>
      </div>
      <div class="kpi-card ${Number(e.cuentas_pendientes) > 0 ? 'kpi-warn' : ''}">
        <span class="kpi-label">Cuentas pendientes</span>
        <strong class="kpi-value">${money(e.cuentas_pendientes)}</strong>
        <span class="kpi-sub">Saldos por cobrar</span>
      </div>
    </div>

    <section class="card">
      <h3 class="section-title">Estado actual de habitaciones (${habitaciones.length})</h3>
      ${habitaciones.length ? `<div class="room-grid">
        ${habitaciones.map(h => {
          const tileClass = h.estado === 'Disponible'
            ? 'tile-disponible'
            : h.estado === 'Mantenimiento'
              ? 'tile-mantenimiento'
              : 'tile-ocupada';
          return `<div class="room-tile ${tileClass}">
            <div class="room-tile-top">
              <span class="room-num">Hab. ${esc(h.numero)}</span>
              ${badgeEstadoHab(h.estado)}
            </div>
            <span class="room-type">${esc(h.tipo)}</span>
            <span class="room-price">${money(h.precio)} / noche</span>
          </div>`;
        }).join('')}
      </div>` : '<p class="status-line">No hay habitaciones registradas.</p>'}
    </section>

    <section class="card">
      <h3 class="section-title">Reservas activas y por confirmar (${activas.length})</h3>
      <div class="results-box">
        ${activas.length ? table([
          ['#', r => `<strong>#${r.id}</strong>`],
          ['Huésped', r => esc(mapaHuespedes.get(r.huesped_id) ?? '—')],
          ['Hab.', r => esc(mapaHabitaciones.get(r.habitacion_id) ?? '—')],
          ['Estadía', r => `${esc(r.entrada)} → ${esc(r.salida)}`],
          ['Estado', r => badgeEstadoRes(r.estado)],
          ['Saldo', r => money(r.saldo)],
        ], activas) : 'No hay reservas pendientes ni en curso en este momento.'}
      </div>
    </section>`;
}