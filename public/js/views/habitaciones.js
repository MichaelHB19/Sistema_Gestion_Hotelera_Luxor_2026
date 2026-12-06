import { api, esRecep, esc, money, msg, table, form, state } from '../api.js';

const badgeEstado = estado => {
  const clase = estado === 'Disponible'
    ? 'badge-disponible'
    : estado === 'Mantenimiento'
      ? 'badge-mantenimiento'
      : 'badge-ocupada';
  return `<span class="badge-status ${clase}">${esc(estado)}</span>`;
};

export async function renderHabitaciones(el) {
  const hs = await api('GET', 'habitaciones');
  el.innerHTML = `
    <div class="page-header">
      <h2>Habitaciones</h2>
      <p>Administra el inventario de cuartos, tarifas y disponibilidad operativa.</p>
    </div>

    ${esRecep() ? `<section class="card">
      <h3 class="section-title">Registrar nueva habitación</h3>
      <div class="form-grid-3">
        <div class="field">
          <label for="numero">Número de habitación</label>
          <input id="numero" placeholder="N°">
        </div>
        <div class="field">
          <label for="tipo">Tipo de habitación</label>
          <select id="tipo">
            <option value="matrimonial">Matrimonial</option>
            <option value="doble">Doble</option>
            <option value="triple">Triple</option>
            <option value="familiar">Familiar</option>
          </select>
        </div>
        <div class="field">
          <label for="precio">Tarifa por noche (S/)</label>
          <input id="precio" type="number" step="0.01" placeholder="Precio">
        </div>
        <div class="form-actions">
          <button id="btn-crear-hab">Agregar</button>
        </div>
      </div>
    </section>` : ''}

    <section class="card">
      <h3 class="section-title">Listado de habitaciones</h3>
      <div class="results-box">
        ${table([
          ['N°', r => `<strong>${esc(r.numero)}</strong>`],
          ['Tipo', r => esc(r.tipo)],
          ['Precio', r => money(r.precio)],
          ['Estado', r => badgeEstado(r.estado)],
          ['Disponibilidad', r => {
            if (!esRecep() || r.estado === 'Ocupada') return '';
            const enMant = r.estado === 'Mantenimiento';
            const siguienteEstado = enMant ? 'Disponible' : 'Mantenimiento';
            const textoTest = enMant ? 'Habilitar' : 'Mantenimiento';
            return `<button
              type="button"
              class="status-switch ${enMant ? 'is-maintenance' : 'is-available'}"
              data-hab="${r.id}"
              data-estado="${siguienteEstado}"
              role="switch"
              aria-checked="${!enMant}"
              title="Clic para cambiar a ${siguienteEstado}">
              <span class="switch-knob" aria-hidden="true"></span>
              <span aria-hidden="true">${enMant ? 'Mantenimiento' : 'Habilitada'}</span>
              <span class="sr-only">${textoTest}</span>
            </button>`;
          }],
        ], hs)}
      </div>
    </section>`;

  el.querySelector('#btn-crear-hab')?.addEventListener('click', async () => {
    await api('POST', 'habitaciones', form(['numero', 'tipo', 'precio']));
    msg('Habitación guardada');
    state.onRefresh();
  });

  el.addEventListener('click', async e => {
    const btn = e.target.closest('[data-hab]');
    if (!btn) return;
    const { hab, estado } = btn.dataset;
    btn.disabled = true;
    await api('PUT', `habitaciones/${hab}/estado`, { estado });
    msg(estado === 'Mantenimiento'
      ? 'Habitación puesta en mantenimiento'
      : 'Habitación habilitada y disponible');
    state.onRefresh();
  });
}