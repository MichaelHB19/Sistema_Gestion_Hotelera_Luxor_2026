import { $, api, esc, money, table } from '../api.js';

export async function renderReportes(el) {
  const hoy = new Date().toISOString().slice(0, 10);
  const s = await api('GET', 'reportes/saldos');

  el.innerHTML = `<div class="card"><h2>Cuentas con saldo pendiente</h2>${table([
    ['Reserva', r => '#' + r.id],
    ['Total', r => money(r.total)],
    ['Pagado', r => money(r.pagado)],
    ['Saldo', r => money(r.saldo)],
  ], s)}</div>
  <div class="card"><h2>Reporte financiero</h2>
    <input id="desde" type="date" value="${hoy}">
    <input id="hasta" type="date" value="${hoy}">
    <button id="btn-financiero">Generar</button>
    <div id="fin"></div>
  </div>`;

  $('#btn-financiero').addEventListener('click', async () => {
    const r = await api('GET', `reportes/financiero?desde=${$('#desde').value}&hasta=${$('#hasta').value}`);
    $('#fin').innerHTML = table([
      ['Medio', x => esc(x.medio)],
      ['Pagos', x => x.n],
      ['Total', x => money(x.total)],
    ], r.porMedio) + `<p><b>Total: ${money(r.total)}</b></p>`;
  });
}