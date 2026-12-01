import { $, api, esRecep, esc, money, msg, table, form, state, tiposDocumento } from '../api.js';

let pagoId = null;
let pagoMedio = 'efectivo';
let modalListo = false;

function selMedio(m) {
  pagoMedio = m;
  document.querySelectorAll('#pago-medios button').forEach(b => b.classList.toggle('active', b.dataset.medio === m));
  $('#pago-extra').classList.toggle('hide', m === 'efectivo');
  if (m === 'yape' && !$('#pago-banco').value) $('#pago-banco').value = 'Yape';
  if (m === 'transferencia' && $('#pago-banco').value === 'Yape') $('#pago-banco').value = '';
}

function cerrarPago() {
  $('#modal-bg').classList.add('hide');
  pagoId = null;
}

function abrirPago(id, saldo) {
  pagoId = id;
  $('#pago-titulo').textContent = `Registrar pago — Reserva #${id}`;
  $('#pago-saldo-info').textContent = `Saldo pendiente: ${money(saldo)}`;
  $('#pago-monto').value = Number(saldo).toFixed(2);
  $('#pago-banco').value = '';
  $('#pago-fecha').value = new Date().toISOString().slice(0, 10);
  $('#pago-op').value = '';
  selMedio('efectivo');
  $('#modal-bg').classList.remove('hide');
  $('#pago-monto').focus();
  $('#pago-monto').select();
}

function initModalPago() {
  if (modalListo) return;
  modalListo = true;

  $('#modal-bg').addEventListener('click', e => { if (e.target.id === 'modal-bg') cerrarPago(); });
  $('#pago-cancelar').addEventListener('click', cerrarPago);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pagoId) cerrarPago(); });

  $('#pago-medios').addEventListener('click', e => {
    const m = e.target.dataset.medio;
    if (m) selMedio(m);
  });

  $('#pago-confirmar').addEventListener('click', async () => {
    const d = { monto: $('#pago-monto').value, medio: pagoMedio };
    if (pagoMedio !== 'efectivo') {
      d.banco = $('#pago-banco').value;
      d.fecha_operacion = $('#pago-fecha').value;
      d.nro_operacion = $('#pago-op').value;
    }
    await api('POST', `pagos/reserva/${pagoId}`, d);
    cerrarPago();
    msg('Pago registrado');
    state.onRefresh();
  });
}

const acciones = r => {
  const ver = `<button class="sec" data-ver="${r.id}">Ver pagos</button>`;
  if (!esRecep()) return ver;
  return ({
    Pendiente: `<button data-act="reservas/${r.id}/confirmar">Confirmar</button><button class="red" data-act="reservas/${r.id}/cancelar">Cancelar</button>`,
    Confirmada: `<button data-act="checkin/${r.id}">Check-in</button><button class="red" data-act="reservas/${r.id}/cancelar">Cancelar</button>`,
    Concluida: '',
    Cancelada: '',
  }[r.estado])
    + (r.estado === 'Confirmada' ? `<button class="sec" data-act="checkout/${r.id}">Check-out</button>` : '')
    + (r.estado !== 'Cancelada' && r.saldo > 0 ? `<button class="sec" data-pagar="${r.id}" data-saldo="${r.saldo}">Pago</button>` : '')
    + ver;
};

export async function renderReservas(el) {
  initModalPago();
  const [rs, hs, hb] = await Promise.all([api('GET', 'reservas'), api('GET', 'huespedes'), api('GET', 'habitaciones')]);
  const nh = id => esc(hs.find(h => h.id === id)?.nombres);
  const nb = id => esc(hb.find(h => h.id === id)?.numero);

  el.innerHTML = `${esRecep() ? `<div class="card"><h2>Nueva reserva</h2>
    <div class="form-row">
      <div class="field"><label for="huesped_id">Huésped</label><select id="huesped_id">${hs.map(h => `<option value="${h.id}">${esc(h.nombres)} (${esc(tiposDocumento[h.tipo_documento] ?? 'Documento')} ${esc(h.documento)})</option>`).join('')}</select></div>
      <div class="field"><label for="habitacion_id">Habitación</label><select id="habitacion_id">${hb.map(h => `<option value="${h.id}">${esc(h.numero)} ${esc(h.tipo)} ${money(h.precio)}</option>`).join('')}</select></div>
      <div class="field"><label for="entrada">Entrada</label><input id="entrada" type="date"></div>
      <div class="field"><label for="salida">Salida</label><input id="salida" type="date"></div>
      <div class="field"><label for="num_huespedes">N° huéspedes</label><input id="num_huespedes" type="number" min="1" value="1"></div>
      <div class="field"><label for="tipo_estadia">Tipo de estadía</label><select id="tipo_estadia"><option>noche<option>horas</select></div>
      <div class="field"><label for="origen">Origen</label><select id="origen"><option>directo<option>booking<option>airbnb</select></div>
      <button id="btn-crear-reserva">Reservar</button>
    </div></div>` : ''}
    <div class="card"><h2>Reservas</h2>${table([
      ['#', r => r.id],
      ['Huésped', r => nh(r.huesped_id)],
      ['Hab.', r => nb(r.habitacion_id)],
      ['Fechas', r => `${esc(r.entrada)} → ${esc(r.salida)}`],
      ['Estado', r => esc(r.estado)],
      ['Total', r => money(r.total)],
      ['Saldo', r => money(r.saldo)],
      ['Acciones', r => acciones(r)],
    ], rs)}</div><div id="pagosDetalle"></div>`;

  $('#btn-crear-reserva')?.addEventListener('click', async () => {
    await api('POST', 'reservas', form(['huesped_id', 'habitacion_id', 'entrada', 'salida', 'num_huespedes', 'tipo_estadia', 'origen']));
    msg('Guardado');
    state.onRefresh();
  });

  el.addEventListener('click', async e => {
    const { act, pagar, saldo, ver } = e.target.dataset;
    if (act) {
      const r = await api('POST', act);
      msg(r.aviso || 'Listo', !r.aviso);
      state.onRefresh();
    } else if (pagar) {
      abrirPago(pagar, saldo);
    } else if (ver) {
      const ps = await api('GET', `pagos/reserva/${ver}`);
      $('#pagosDetalle').innerHTML = `<div class="card"><h3>Pagos de reserva #${ver}</h3>${ps.length ? table([
        ['Fecha', r => esc(r.creado)],
        ['Medio', r => esc(r.medio)],
        ['Monto', r => money(r.monto)],
        ['Banco', r => esc(r.banco || '-')],
        ['N° Operación', r => esc(r.nro_operacion || '-')],
      ], ps) : '<p>Sin pagos registrados.</p>'}</div>`;
    }
  });
}
