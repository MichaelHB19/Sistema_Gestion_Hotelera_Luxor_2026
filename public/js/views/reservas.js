import { $, api, puedeOperar, esc, money, msg, table, obtenerMapaDocumentos, state } from '../api.js';

let pago = null;
let pagoMedio = 'efectivo';
let modalListo = false;

function selMedio(m) {
  pagoMedio = m;
  document.querySelectorAll('#pago-medios button').forEach(b => {
    b.classList.toggle('active', b.dataset.medio === m);
    b.setAttribute('aria-pressed', String(b.dataset.medio === m));
  });
  const cfgMedio = (state.config.medios_pago ?? []).find(x => x.id === m);
  const requiereDetalle = cfgMedio ? cfgMedio.requiere_detalle : m !== 'efectivo';
  $('#pago-extra').classList.toggle('hide', !requiereDetalle);
  const box = $('#pago-destino-box');
  if (requiereDetalle && cfgMedio) {
    const esTel = ['yape', 'plin'].includes(cfgMedio.id);
    box.innerHTML = `
      <div style="font-weight:600; color:#0f172a; margin-bottom:2px;">Destino: ${esc(cfgMedio.nombre)}</div>
      ${cfgMedio.titular ? `<div style="color:#334155;"><strong>Titular:</strong> ${esc(cfgMedio.titular)}</div>` : ''}
      ${cfgMedio.cuenta ? `<div style="color:#334155;"><strong>${esTel ? 'Teléfono' : 'N° de cuenta'}:</strong> ${esc(cfgMedio.cuenta)}</div>` : ''}
    `;
  } else {
    box.innerHTML = '';
  }
}

function cerrarPago() {
  $('#modal-bg').classList.add('hide');
  const origen = pago?.origen;
  pago = null;
  if (origen?.isConnected) origen.focus();
}

// Mantiene el foco del teclado dentro del modal mientras está abierto.
function atraparFoco(e) {
  if (e.key !== 'Tab' || !pago) return;
  const enfocables = [...$('#modal-box').querySelectorAll('input, button')].filter(x => x.offsetParent !== null && !x.disabled);
  const primero = enfocables[0];
  const ultimo = enfocables.at(-1);
  if (e.shiftKey && document.activeElement === primero) {
    e.preventDefault();
    ultimo.focus();
  } else if (!e.shiftKey && document.activeElement === ultimo) {
    e.preventDefault();
    primero.focus();
  }
}

function abrirPago(id, saldo, actualizar) {
  pago = { id, actualizar, origen: document.activeElement };
  const medios = state.config.medios_pago ?? [{ id: 'efectivo', nombre: 'Efectivo', requiere_detalle: false }];
  $('#pago-medios').innerHTML = medios.map((m, idx) =>
    `<button type="button" data-medio="${esc(m.id)}" class="${idx === 0 ? 'active' : ''}" aria-pressed="${idx === 0}">${esc(m.nombre)}</button>`
  ).join('');
  $('#pago-titulo').textContent = `Registrar pago — Reserva #${id}`;
  $('#pago-saldo-info').textContent = `Saldo pendiente: ${money(saldo)}`;
  $('#pago-monto').value = Number(saldo).toFixed(2);
  $('#pago-fecha').value = new Date().toISOString().slice(0, 10);
  $('#pago-op').value = '';
  selMedio(medios[0].id);
  $('#modal-bg').classList.remove('hide');
  $('#pago-monto').focus();
  $('#pago-monto').select();
}

function initModalPago() {
  if (modalListo) return;
  modalListo = true;

  $('#modal-bg').addEventListener('click', e => { if (e.target.id === 'modal-bg') cerrarPago(); });
  $('#pago-cancelar').addEventListener('click', cerrarPago);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pago) cerrarPago(); });
  $('#modal-box').addEventListener('keydown', atraparFoco);
  $('#pago-monto').addEventListener('keydown', e => { if (e.key === 'Enter') $('#pago-confirmar').click(); });

  $('#pago-medios').addEventListener('click', e => {
    const m = e.target.dataset.medio;
    if (m) selMedio(m);
  });

  $('#pago-confirmar').addEventListener('click', async () => {
    const pendiente = pago;
    if (!pendiente) return;
    const d = { monto: $('#pago-monto').value, medio: pagoMedio };
    const cfgMedio = (state.config.medios_pago ?? []).find(x => x.id === pagoMedio);
    if (cfgMedio ? cfgMedio.requiere_detalle : pagoMedio !== 'efectivo') {
      d.banco = cfgMedio
        ? [cfgMedio.nombre, cfgMedio.cuenta, cfgMedio.titular].filter(Boolean).join(' · ')
        : pagoMedio;
      d.fecha_operacion = $('#pago-fecha').value;
      d.nro_operacion = $('#pago-op').value;
    }
    await api('POST', `pagos/reserva/${pendiente.id}`, d);
    cerrarPago();
    msg('Pago registrado');
    await pendiente.actualizar();
  });
}

const badgeReserva = estado => {
  const clase = {
    Pendiente: 'badge-pendiente',
    Confirmada: 'badge-confirmada',
    Concluida: 'badge-concluida',
    Cancelada: 'badge-cancelada',
  }[estado] ?? '';
  return `<span class="badge-status ${clase}">${esc(estado)}</span>`;
};

const acciones = r => {
  const ver = `<button class="sec" data-ver="${r.id}">Ver pagos</button>`;
  const detalle = `<button class="sec" data-detalle-reserva="${r.id}">Ver reserva</button>`;
  if (!puedeOperar()) return detalle + ver;
  return ({
    Pendiente: `<button data-act="reservas/${r.id}/confirmar">Confirmar</button><button class="red" data-act="reservas/${r.id}/cancelar">Cancelar</button>`,
    Confirmada: r.editable ? `<button data-act="checkin/${r.id}">Check-in</button><button class="red" data-act="reservas/${r.id}/cancelar">Cancelar</button>` : '',
    Concluida: '',
    Cancelada: '',
  }[r.estado])
    + (r.estado === 'Confirmada' && !r.editable ? `<button class="sec" data-act="checkout/${r.id}">Check-out</button>` : '')
    + (r.estado !== 'Cancelada' && r.saldo > 0 ? `<button class="sec" data-pagar="${r.id}" data-saldo="${r.saldo}">Pago</button>` : '')
    + (r.editable ? `<button class="sec" data-editar-reserva="${r.id}">Editar</button>` : '')
    + detalle + ver;
};

const opciones = (items, actual) => items.map(([valor, etiqueta]) =>
  `<option value="${esc(valor)}"${String(valor) === String(actual) ? ' selected' : ''}>${esc(etiqueta)}</option>`
).join('');

const nombreCompleto = h => h.apellidos ? `${h.nombres} ${h.apellidos}` : h.nombres;

function camposReserva(huespedes, habitaciones, r = {}, prefijo = '') {
  const tiposDocumento = obtenerMapaDocumentos();
  const hs = huespedes.map(h => [
    h.id, `${nombreCompleto(h)} (${tiposDocumento[h.tipo_documento] ?? 'Documento'} ${h.documento})`,
  ]);
  const hb = habitaciones.map(h => [h.id, `${h.numero} ${h.tipo} ${money(h.precio)}`]);
  const origenes = (state.config.origenes_reserva ?? ['directo', 'booking', 'airbnb']).map(o => [o, o]);
  return `
    <div class="field"><label for="${prefijo}huesped_id">Huésped</label>
      <select id="${prefijo}huesped_id" name="huesped_id" required ${r.pagado > 0 ? 'disabled' : ''}>${opciones(hs, r.huesped_id)}</select></div>
    <div class="field"><label for="${prefijo}habitacion_id">Habitación</label>
      <select id="${prefijo}habitacion_id" name="habitacion_id" required>${opciones(hb, r.habitacion_id)}</select></div>
    <div class="field"><label for="${prefijo}entrada">Entrada</label>
      <input id="${prefijo}entrada" name="entrada" type="date" value="${esc(r.entrada)}" required></div>
    <div class="field"><label for="${prefijo}salida">Salida</label>
      <input id="${prefijo}salida" name="salida" type="date" value="${esc(r.salida)}" required></div>
    <div class="field"><label for="${prefijo}num_huespedes">N.º huéspedes</label>
      <input id="${prefijo}num_huespedes" name="num_huespedes" type="number" min="1" value="${esc(r.num_huespedes ?? 1)}" required></div>
    <div class="field"><label for="${prefijo}tipo_estadia">Tipo de estadía</label>
      <select id="${prefijo}tipo_estadia" name="tipo_estadia">${opciones([['noche', 'noche'], ['horas', 'horas']], r.tipo_estadia)}</select></div>
    <div class="field"><label for="${prefijo}origen">Origen</label>
      <select id="${prefijo}origen" name="origen">${opciones(origenes, r.origen)}</select></div>
    <div class="field"><label for="${prefijo}comision">Comisión (${esc(state.config.moneda)})</label>
      <input id="${prefijo}comision" name="comision" type="number" step="any" value="${esc(r.comision ?? 0)}"></div>`;
}

export async function renderReservas(el) {
  initModalPago();
  const [rs, hs, hb] = await Promise.all([api('GET', 'reservas'), api('GET', 'huespedes'), api('GET', 'habitaciones')]);
  const huespedes = new Map(hs.map(h => [h.id, nombreCompleto(h)]));
  const habitaciones = new Map(hb.map(h => [h.id, h.numero]));

  el.innerHTML = `
    <div class="page-header">
      <h2>Reservas</h2>
      <p>Gestiona el calendario de alojamiento, check-in, check-out y pagos asociados.</p>
    </div>

    ${puedeOperar() ? `<form id="form-crear-reserva" class="card">
      <h3 class="section-title">Nueva reserva</h3>
      <div class="form-grid-4">
        ${camposReserva(hs, hb)}
        <div class="form-actions">
          <button id="btn-crear-reserva">Reservar</button>
        </div>
      </div>
    </form>` : ''}

    <div id="panel-reserva"></div>

    <section class="card">
      <h3 class="section-title">Listado y filtros de reservas</h3>
      <form id="filtros-reservas" class="search-bar">
        <div class="field search-main">
          <label for="filtro-reservas-criterio">N.º de reserva, huésped, documento o habitación</label>
          <input id="filtro-reservas-criterio" name="criterio" type="search" placeholder="Buscar reserva...">
        </div>
        <div class="field search-filter">
          <label for="filtro-reservas-estado">Estado</label>
          <select id="filtro-reservas-estado" name="estado">
            <option value="">Todos</option><option value="Pendiente">Pendiente</option>
            <option value="Confirmada">Confirmada</option><option value="Cancelada">Cancelada</option>
            <option value="Concluida">Concluida</option>
          </select>
        </div>
        <div class="field">
          <label for="filtro-reservas-desde">Desde</label>
          <input id="filtro-reservas-desde" name="desde" type="date">
        </div>
        <div class="field">
          <label for="filtro-reservas-hasta">Hasta</label>
          <input id="filtro-reservas-hasta" name="hasta" type="date">
        </div>
        <button id="btn-filtrar-reservas">Filtrar</button>
        <button id="btn-limpiar-reservas" type="reset" class="sec">Limpiar</button>
      </form>
      <p id="resultado-reservas" class="status-line" role="status"></p>
      <div id="lista-reservas" class="results-box"></div>
    </section>

    <div id="pagosDetalle"></div>`;

  const lista = el.querySelector('#lista-reservas');
  const resultado = el.querySelector('#resultado-reservas');
  const panel = el.querySelector('#panel-reserva');
  const filtro = el.querySelector('#filtros-reservas');
  const columnas = [
    ['#', r => `<strong>#${r.id}</strong>`],
    ['Huésped', r => esc(huespedes.get(r.huesped_id))],
    ['Hab.', r => esc(habitaciones.get(r.habitacion_id))],
    ['Fechas', r => `${esc(r.entrada)} → ${esc(r.salida)}`],
    ['Estado', r => badgeReserva(r.estado)],
    ['Total', r => money(r.total)],
    ['Saldo', r => money(r.saldo)],
    ['Acciones', r => acciones(r)],
  ];
  function mostrarLista(reservas) {
    resultado.textContent = reservas.length
      ? `${reservas.length} ${reservas.length === 1 ? 'reserva' : 'reservas'}`
      : 'No se encontraron reservas.';
    lista.innerHTML = reservas.length ? table(columnas, reservas) : 'Sin registros para mostrar.';
  }
  let filtroActivo = '';
  let consultas = 0;
  async function actualizar(criterios = filtroActivo) {
    const consulta = ++consultas;
    const reservas = await api('GET', criterios ? `reservas?${criterios}` : 'reservas');
    if (consulta !== consultas) return;
    filtroActivo = criterios;
    mostrarLista(reservas);
  }
  mostrarLista(rs);

  filtro.addEventListener('submit', async e => {
    e.preventDefault();
    await actualizar(new URLSearchParams(new FormData(filtro)).toString());
  });
  filtro.addEventListener('reset', async () => { await actualizar(''); });

  const alta = el.querySelector('#form-crear-reserva');
  alta?.addEventListener('submit', async e => {
    e.preventDefault();
    await api('POST', 'reservas', Object.fromEntries(new FormData(alta)));
    alta.reset();
    msg('Guardado');
    await actualizar();
  });

  function cerrarPanel(disparador) {
    panel.replaceChildren();
    if (disparador.isConnected) disparador.focus();
    else filtro.querySelector('#btn-filtrar-reservas').focus();
  }

  function mostrarDetalle(r, disparador) {
    panel.innerHTML = `<section class="card" aria-labelledby="titulo-detalle-reserva">
      <h3 id="titulo-detalle-reserva" class="section-title" tabindex="-1">Reserva #${r.id}</h3>
      <dl class="detail-grid">
        <div class="detail-item"><dt>Huésped</dt><dd>${esc(huespedes.get(r.huesped_id))}</dd></div>
        <div class="detail-item"><dt>Habitación</dt><dd>${esc(habitaciones.get(r.habitacion_id))}</dd></div>
        <div class="detail-item"><dt>Estadía</dt><dd>${esc(r.entrada)} → ${esc(r.salida)} · ${esc(r.tipo_estadia)} · ${esc(r.num_huespedes)} ${r.num_huespedes === 1 ? 'huésped' : 'huéspedes'}</dd></div>
        <div class="detail-item"><dt>Estado</dt><dd>${badgeReserva(r.estado)}</dd></div>
        <div class="detail-item"><dt>Origen y comisión</dt><dd>${esc(r.origen)} · ${money(r.comision)}</dd></div>
        <div class="detail-item"><dt>Importes</dt><dd>Total ${money(r.total)} · Pagado ${money(r.pagado)} · Saldo ${money(r.saldo)}</dd></div>
      </dl>
      <button id="btn-cerrar-detalle-reserva" class="sec">Cerrar</button>
    </section>`;
    panel.querySelector('#btn-cerrar-detalle-reserva').addEventListener('click', () => cerrarPanel(disparador));
    panel.querySelector('h3').focus();
  }

  function mostrarEdicion(r, disparador) {
    panel.innerHTML = `<form id="form-editar-reserva" class="card" aria-labelledby="titulo-editar-reserva">
      <h3 id="titulo-editar-reserva" class="section-title">Editar reserva #${r.id}</h3>
      ${r.pagado > 0 ? '<p class="status-line">El huésped se conserva porque la reserva ya tiene pagos.</p>' : ''}
      <div class="form-grid-4">
        ${camposReserva(hs, hb, r, 'editar-')}
        <div class="form-actions">
          <button id="btn-cancelar-edicion-reserva" type="button" class="sec">Descartar cambios</button>
          <button id="btn-guardar-reserva">Guardar cambios</button>
        </div>
      </div>
    </form>`;
    const edicion = panel.querySelector('form');
    edicion.querySelector('#btn-cancelar-edicion-reserva').addEventListener('click', () => cerrarPanel(disparador));
    edicion.querySelector('select:not(:disabled)').focus();
    edicion.addEventListener('submit', async e => {
      e.preventDefault();
      await api('PUT', `reservas/${r.id}`, Object.fromEntries(new FormData(edicion)));
      await actualizar();
      if (edicion.isConnected) cerrarPanel(lista.querySelector(`[data-editar-reserva="${r.id}"]`) ?? disparador);
      msg('Reserva actualizada');
    });
  }

  el.addEventListener('click', async e => {
    const { act, pagar, saldo, ver, editarReserva, detalleReserva } = e.target.dataset;
    if (act) {
      const cancelar = act.endsWith('/cancelar');
      const id = act.match(/\d+/)?.[0];
      if (cancelar && !window.confirm(`¿Cancelar la reserva #${id}? La habitación quedará libre y la reserva no podrá reactivarse.`)) return;
      const r = await api('POST', act);
      msg(r.aviso || 'Listo', !r.aviso);
      await actualizar();
    } else if (pagar) {
      abrirPago(pagar, saldo, actualizar);
    } else if (editarReserva || detalleReserva) {
      const r = await api('GET', `reservas/${editarReserva || detalleReserva}`);
      if (editarReserva && r.editable) mostrarEdicion(r, e.target);
      else mostrarDetalle(r, e.target);
    } else if (ver) {
      const ps = await api('GET', `pagos/reserva/${ver}`);
      $('#pagosDetalle').innerHTML = `<section class="card">
        <h3 class="section-title">Pagos de reserva #${ver}</h3>
        <div class="results-box">
          ${ps.length ? table([
            ['Fecha', r => esc(r.creado)],
            ['Medio', r => esc(r.medio)],
            ['Monto', r => money(r.monto)],
            ['Registrado por', r => esc(r.registrado_por ?? 'Sin responsable registrado')],
            ['Banco', r => esc(r.banco || '-')],
            ['N° Operación', r => esc(r.nro_operacion || '-')],
          ], ps) : 'Sin pagos registrados.'}
        </div>
      </section>`;
    }
  });
}