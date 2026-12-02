import { api, esRecep, esc, money, msg, table } from '../api.js';

export async function renderPagos(el) {
  el.innerHTML = `<section class="card">
    <h2>Pagos</h2>
    <form id="filtros-pagos" class="form-row">
      <div class="field"><label for="filtro-pago-huesped">Nombre o documento del huésped</label>
        <input id="filtro-pago-huesped" name="huesped" type="search"></div>
      <div class="field"><label for="filtro-pago-desde">Desde</label>
        <input id="filtro-pago-desde" name="desde" type="date"></div>
      <div class="field"><label for="filtro-pago-hasta">Hasta</label>
        <input id="filtro-pago-hasta" name="hasta" type="date"></div>
      <div class="field"><label for="filtro-pago-medio">Medio</label>
        <select id="filtro-pago-medio" name="medio">
          <option value="">Todos</option><option value="efectivo">Efectivo</option>
          <option value="transferencia">Transferencia</option><option value="yape">Yape</option>
        </select></div>
      <button>Filtrar</button><button type="reset" class="sec">Limpiar</button>
    </form>
    <p id="resultado-pagos" role="status"></p>
    <div id="lista-pagos"></div>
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
    ['Reserva', p => '#' + p.reserva_id],
    ['Medio', p => esc(p.medio)],
    ['Monto', p => money(p.monto)],
    ['Acciones', p => `<button class="sec" data-pago="${p.id}">Ver pago</button>`],
  ];

  async function actualizar(criterios = filtroActivo) {
    const consulta = ++consultas;
    const encontrados = await api('GET', criterios ? `pagos?${criterios}` : 'pagos');
    if (consulta !== consultas) return;
    filtroActivo = criterios;
    pagos = encontrados;
    detalle.replaceChildren();
    lista.innerHTML = pagos.length ? table(columnas, pagos) : '';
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
    const puedeEliminar = esRecep() && ['Pendiente', 'Cancelada'].includes(p.estado_reserva);
    detalle.innerHTML = `<section class="card" aria-labelledby="titulo-detalle-pago">
      <h3 id="titulo-detalle-pago" tabindex="-1">Pago #${p.id}</h3>
      <dl>
        <dt>Reserva</dt><dd>#${p.reserva_id} · ${esc(p.estado_reserva)}</dd>
        <dt>Huésped</dt><dd>${esc(p.huesped)}</dd>
        <dt>Fecha</dt><dd>${esc(p.fecha)}</dd>
        <dt>Medio y monto</dt><dd>${esc(p.medio)} · ${money(p.monto)}</dd>
        <dt>Registrado por</dt><dd>${esc(p.registrado_por ?? 'Sin responsable registrado')}</dd>
        <dt>Banco</dt><dd>${esc(p.banco || '—')}</dd>
        <dt>N.º de operación</dt><dd>${esc(p.nro_operacion || '—')}</dd>
      </dl>
      <button class="sec" id="cerrar-detalle-pago">Cerrar</button>
      ${puedeEliminar ? '<button class="red" id="eliminar-pago">Eliminar pago</button>' : ''}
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
