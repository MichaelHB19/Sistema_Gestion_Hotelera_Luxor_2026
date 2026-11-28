import { $, api, esRecep, esc, msg, table, form, state } from '../api.js';

const tablaH = hs => table([
  ['Nombres', r => esc(r.nombres)],
  ['Documento de Identidad', r => esc(r.documento)],
  ['Departamento', r => esc(r.procedencia)],
  ['Contacto', r => esc(r.contacto)],
  ['', r => `<button class="sec" data-hist="${r.id}">Historial</button>`],
], hs);

export async function renderHuespedes(el) {
  const hs = await api('GET', 'huespedes');
  el.innerHTML = `<div class="card"><h2>Huéspedes</h2>
    ${esRecep() ? `<div>
      <input id="nombres" placeholder="Nombres">
      <input id="documento" placeholder="Documento de Identidad">
      <input id="procedencia" placeholder="Departamento">
      <input id="contacto" placeholder="Contacto">
      <button id="btn-crear-huesped">Registrar</button>
    </div>` : ''}
    <div>
      <input id="busca" placeholder="Buscar por documento de identidad">
      <button class="sec" id="btn-buscar-huesped">Buscar</button>
    </div>
    <div id="lista">${tablaH(hs)}</div>
  </div><div id="hist"></div>`;

  const buscar = async () => {
    const v = $('#busca').value;
    $('#lista').innerHTML = tablaH(await api('GET', 'huespedes?documento=' + encodeURIComponent(v)));
  };

  $('#btn-crear-huesped')?.addEventListener('click', async () => {
    await api('POST', 'huespedes', form(['nombres', 'documento', 'procedencia', 'contacto']));
    msg('Guardado');
    state.onRefresh();
  });

  $('#btn-buscar-huesped').addEventListener('click', buscar);
  $('#busca').addEventListener('keydown', e => { if (e.key === 'Enter') buscar(); });

  el.addEventListener('click', async e => {
    const id = e.target.dataset.hist;
    if (!id) return;
    const h = await api('GET', `huespedes/${id}/historial`);
    $('#hist').innerHTML = `<div class="card"><h3>Historial (3 años)</h3>${table([
      ['Hab.', r => esc(r.numero)],
      ['Fechas', r => `${esc(r.entrada)} → ${esc(r.salida)}`],
      ['Estado', r => esc(r.estado)],
    ], h)}</div>`;
  });
}