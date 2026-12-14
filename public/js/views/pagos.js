import { api, puedeOperar, esc, money, msg, table, obtenerMapaMedios, state } from '../api.js';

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

export async function renderPagos(el) {
  const mediosMap = obtenerMapaMedios();
  const opcionesMedios = (state.config.medios_pago ?? [])
    .map(m => `<option value="${esc(m.id)}">${esc(m.nombre)}</option>`).join('');

  el.innerHTML = `
    <div class="page-header">
      <h2>Pagos</h2>
      <p>Consulta el historial de abonos recibidos, verifica comprobantes y audita saldos.</p>
    </div>

    <section class="card">
      <h3 class="section-title">Consulta y filtros de pagos</h3>
      <form id="filtros-pagos" class="search-bar">
        <div class="field search-main">
          <label for="filtro-pago-huesped">Nombre o documento del huésped</label>
          <input id="filtro-pago-huesped" name="huesped" type="search" placeholder="Buscar por nombre o DNI...">
        </div>
        <div class="field">
          <label for="filtro-pago-desde">Desde</label>
          <input id="filtro-pago-desde" name="desde" type="date">
        </div>
        <div class="field">
          <label for="filtro-pago-hasta">Hasta</label>
          <input id="filtro-pago-hasta" name="hasta" type="date">
        </div>
        <div class="field search-filter">
          <label for="filtro-pago-medio">Medio</label>
          <select id="filtro-pago-medio" name="medio">
            <option value="">Todos</option>
            ${opcionesMedios}
          </select>
        </div>
        <button>Filtrar</button>
        <button type="reset" class="sec">Limpiar</button>
      </form>
      <p id="resultado-pagos" class="status-line" role="status"></p>
      <div id="lista-pagos" class="results-box"></div>
    </section>

    <div id="detalle-pago"></div>`;

  const filtro = el.querySelector('form');
  const lista = el.querySelector('#lista-pagos');
  const resultado = el.querySelector('#resultado-pagos');
  const detalle = el.querySelector('#detalle-pago');
  let pagos = [];
  let filtroActivo = '';
  let consultas = 0;

  const columnas = [
    ['Fecha', p => esc(p.fecha)],
    ['Huésped', p => esc(p.huesped)],
    ['Reserva', p => `<strong>#${p.reserva_id}</strong>`],
    ['Medio', p => badgeMedio(mediosMap[p.medio] ?? p.medio)],
    ['Monto', p => `<strong>${money(p.monto)}</strong>`],
    ['Acciones', p => `<button class="sec" data-pago="${p.id}">Ver pago</button>`],
  ];

  async function actualizar(criterios = filtroActivo) {
    const consulta = ++consultas;
    const encontrados = await api('GET', criterios ? `pagos?${criterios}` : 'pagos');
    if (consulta !== consultas) return;
    filtroActivo = criterios;
    pagos = encontrados;
    detalle.replaceChildren();
    lista.innerHTML = pagos.length ? table(columnas, pagos) : 'Sin registros para mostrar.';
    resultado.textContent = pagos.length ? `Pagos encontrados: ${pagos.length}` : 'No se encontraron pagos.';
  }

  filtro.addEventListener('submit', async e => {
    e.preventDefault();
    await actualizar(new URLSearchParams(new FormData(filtro)).toString());
  });
  filtro.addEventListener('reset', async () => { await actualizar(''); });

  lista.addEventListener('click', e => {
    const p = pagos.find(item => item.id === Number(e.target.dataset.pago));
    if (!p) return;
    const puedeEliminar = puedeOperar() && ['Pendiente', 'Cancelada'].includes(p.estado_reserva);
    detalle.innerHTML = `<section class="card" aria-labelledby="titulo-detalle-pago">
      <h3 id="titulo-detalle-pago" class="section-title" tabindex="-1">Detalle del Pago #${p.id}</h3>
      <dl class="detail-grid">
        <div class="detail-item"><dt>Reserva</dt><dd>#${p.reserva_id} · ${esc(p.estado_reserva)}</dd></div>
        <div class="detail-item"><dt>Huésped</dt><dd>${esc(p.huesped)}</dd></div>
        <div class="detail-item"><dt>Fecha</dt><dd>${esc(p.fecha)}</dd></div>
        <div class="detail-item"><dt>Medio y monto</dt><dd>${badgeMedio(mediosMap[p.medio] ?? p.medio)} · <strong>${money(p.monto)}</strong></dd></div>
        <div class="detail-item"><dt>Registrado por</dt><dd>${esc(p.registrado_por ?? 'Sin responsable registrado')}</dd></div>
        <div class="detail-item"><dt>Banco</dt><dd>${esc(p.banco || '—')}</dd></div>
        <div class="detail-item"><dt>N.º de operación</dt><dd>${esc(p.nro_operacion || '—')}</dd></div>
      </dl>
      <div class="card-actions">
        <button class="sec" id="cerrar-detalle-pago">Cerrar</button>
        ${puedeEliminar ? '<button class="red" id="eliminar-pago">Eliminar pago</button>' : ''}
      </div>
    </section>`;
    detalle.querySelector('h3').focus();
    detalle.querySelector('#cerrar-detalle-pago').addEventListener('click', () => {
      detalle.replaceChildren();
      e.target.focus();
    });
    detalle.querySelector('#eliminar-pago')?.addEventListener('click', async evento => {
      if (!window.confirm(`¿Eliminar el pago #${p.id} de ${money(p.monto)}?`)) return;
      const boton = evento.currentTarget;
      boton.disabled = true;
      try {
        await api('DELETE', `pagos/${p.id}`);
        await actualizar();
        const reserva = await api('GET', `reservas/${p.reserva_id}`);
        resultado.textContent = `Pago eliminado. Saldo de la reserva #${p.reserva_id}: ${money(reserva.saldo)}.`;
        filtro.querySelector('button').focus();
      } catch (error) {
        msg(error.message, false);
      } finally {
        boton.disabled = false;
      }
    });
  });

  await actualizar();
}