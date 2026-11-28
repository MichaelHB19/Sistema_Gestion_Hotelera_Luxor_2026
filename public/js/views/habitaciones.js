import { api, esRecep, esc, money, msg, table, form, state } from '../api.js';

export async function renderHabitaciones(el) {
  const hs = await api('GET', 'habitaciones');
  el.innerHTML = `<div class="card"><h2>Habitaciones</h2>
    ${esRecep() ? `<div>
      <input id="numero" placeholder="N°">
      <select id="tipo"><option>matrimonial<option>doble<option>triple<option>familiar</select>
      <input id="precio" type="number" placeholder="Precio">
      <button id="btn-crear-hab">Agregar</button>
    </div>` : ''}
    ${table([
      ['N°', r => esc(r.numero)],
      ['Tipo', r => esc(r.tipo)],
      ['Precio', r => money(r.precio)],
      ['Estado', r => esc(r.estado)],
      ['', r => esRecep() && r.estado !== 'Ocupada'
        ? `<button class="sec" data-hab="${r.id}" data-estado="${r.estado === 'Mantenimiento' ? 'Disponible' : 'Mantenimiento'}">${r.estado === 'Mantenimiento' ? 'Habilitar' : 'Mantenimiento'}</button>`
        : ''],
    ], hs)}
  </div>`;

  el.querySelector('#btn-crear-hab')?.addEventListener('click', async () => {
    await api('POST', 'habitaciones', form(['numero', 'tipo', 'precio']));
    msg('Guardado');
    state.onRefresh();
  });

  el.addEventListener('click', async e => {
    const { hab, estado } = e.target.dataset;
    if (!hab) return;
    await api('PUT', `habitaciones/${hab}/estado`, { estado });
    state.onRefresh();
  });
}