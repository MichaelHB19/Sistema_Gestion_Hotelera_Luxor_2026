import { $, api, esc, money, table } from '../api.js';

const badgeMedio = medio => {
  const m = String(medio ?? '').toLowerCase();
  const clase = m === 'efectivo'
    ? 'badge-efectivo'
    : m === 'transferencia'
      ? 'badge-transferencia'
      : m === 'yape'
        ? 'badge-yape'
        : '';
  return `<span class="badge-status ${clase}">${esc(medio)}</span>`;
};

const fechaISO = diasAtras => {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  return d.toISOString().slice(0, 10);
};

export async function renderReportes(el) {
  const hoy = fechaISO(0);
  const s = await api('GET', 'reportes/saldos');

  const totalFacturado = s.reduce((acc, r) => acc + Number(r.total || 0), 0);
  const totalPagado = s.reduce((acc, r) => acc + Number(r.pagado || 0), 0);
  const totalSaldo = s.reduce((acc, r) => acc + Number(r.saldo || 0), 0);

  el.innerHTML = `
    <div class="page-header" style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
      <div>
        <h2>Reportes y Control Financiero</h2>
        <p>Monitorea cuentas por cobrar y consolida los ingresos recaudados por período y medio de pago.</p>
      </div>
      <button type="button" class="sec no-print" id="btn-imprimir-reporte">Imprimir reporte</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">Reservas con saldo</span>
        <strong class="kpi-value">${s.length}</strong>
        <span class="kpi-sub">Facturado: ${money(totalFacturado)}</span>
      </div>
      <div class="kpi-card kpi-ok">
        <span class="kpi-label">Abonado en cuentas activas</span>
        <strong class="kpi-value">${money(totalPagado)}</strong>
        <span class="kpi-sub">Pagos parciales recibidos</span>
      </div>
      <div class="kpi-card ${totalSaldo > 0 ? 'kpi-warn' : ''}">
        <span class="kpi-label">Saldo pendiente por cobrar</span>
        <strong class="kpi-value">${money(totalSaldo)}</strong>
        <span class="kpi-sub">${totalSaldo > 0 ? 'Requiere cobro antes de check-out' : 'Sin deudas pendientes'}</span>
      </div>
    </div>

    <section class="card">
      <h3 class="section-title">Cuentas con saldo pendiente</h3>
      <div class="results-box">
        ${s.length ? table([
          ['Reserva', r => `<strong>#${r.id}</strong>`],
          ['Total', r => money(r.total)],
          ['Pagado', r => money(r.pagado)],
          ['Saldo pendiente', r => `<strong style="color:#d97706;">${money(r.saldo)}</strong>`],
        ], s) : 'No existen cuentas con saldo pendiente en este momento.'}
      </div>
    </section>

    <section class="card">
      <h3 class="section-title">Reporte financiero por rango de fechas</h3>
      <div class="search-bar no-print">
        <div class="field">
          <label for="desde">Desde</label>
          <input id="desde" type="date" value="${hoy}">
        </div>
        <div class="field">
          <label for="hasta">Hasta</label>
          <input id="hasta" type="date" value="${hoy}">
        </div>
        <div class="field">
          <label>Rango rápido</label>
          <div class="quick-dates">
            <button type="button" data-rango="0">Hoy</button>
            <button type="button" data-rango="7">7 días</button>
            <button type="button" data-rango="30">30 días</button>
          </div>
        </div>
        <button id="btn-financiero">Generar</button>
      </div>
      <div id="fin" class="results-box">Selecciona un rango de fechas y presiona <strong>Generar</strong> para visualizar los ingresos.</div>
    </section>`;

  el.querySelector('#btn-imprimir-reporte')?.addEventListener('click', () => window.print());

  el.querySelectorAll('[data-rango]').forEach(btn => {
    btn.addEventListener('click', () => {
      const dias = Number(btn.dataset.rango);
      $('#desde').value = fechaISO(dias);
      $('#hasta').value = hoy;
    });
  });

  $('#btn-financiero').addEventListener('click', async () => {
    const desde = $('#desde').value;
    const hasta = $('#hasta').value;
    const r = await api('GET', `reportes/financiero?desde=${desde}&hasta=${hasta}`);
    const totalGeneral = Number(r.total || 0);

    if (!r.porMedio || !r.porMedio.length) {
      $('#fin').innerHTML = `No se registraron ingresos entre <strong>${esc(desde)}</strong> y <strong>${esc(hasta)}</strong>.`;
      return;
    }

    $('#fin').innerHTML = `
      ${table([
        ['Medio de pago', x => badgeMedio(x.medio)],
        ['Operaciones', x => `${x.n} ${x.n === 1 ? 'pago' : 'pagos'}`],
        ['Participación', x => {
          const pct = totalGeneral > 0 ? Math.round((Number(x.total) / totalGeneral) * 100) : 0;
          return `<div style="min-width:120px;">
            <span style="font-size:12px; color:#475569; font-weight:600;">${pct}%</span>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
          </div>`;
        }],
        ['Total recaudado', x => `<strong>${money(x.total)}</strong>`],
      ], r.porMedio)}
      <div class="fin-summary">
        <span>Total recaudado (${esc(desde)} al ${esc(hasta)})</span>
        <strong>${money(totalGeneral)}</strong>
      </div>`;
  });
}
