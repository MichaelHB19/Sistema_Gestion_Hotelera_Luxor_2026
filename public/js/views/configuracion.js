import { $, api, esc, initMediosPagoSelector, initTagInput, msg, opcionesMonedaHtml, state } from '../api.js';

export async function renderConfiguracion(el) {
  const cfg = await api('GET', 'config');
  state.config = cfg;

  const docsLineas = (cfg.tipos_documento ?? [])
    .map(d => `${d.id} | ${d.nombre} | ${d.patron} | ${d.ayuda ?? ''}`)
    .join('\n');

  el.innerHTML = `
    <div class="page-header">
      <h2>Configuración del Hotel</h2>
      <p>Personaliza la identidad del establecimiento, moneda y catálogos operativos de la plantilla.</p>
    </div>

    <form id="form-config-hotel" class="card">
      <h3 class="section-title">Identidad y moneda</h3>
      <div class="form-grid-3" style="margin-bottom: 20px;">
        <div class="field">
          <label for="cfg-nombre">Nombre del hotel</label>
          <input id="cfg-nombre" value="${esc(cfg.hotel_nombre)}" required>
        </div>
        <div class="field">
          <label for="cfg-subtitulo">Subtítulo o eslogan</label>
          <input id="cfg-subtitulo" value="${esc(cfg.hotel_subtitulo)}">
        </div>
        <div class="field">
          <label for="cfg-moneda">Moneda</label>
          <select id="cfg-moneda" required>${opcionesMonedaHtml(cfg.moneda)}</select>
        </div>
      </div>

      <h3 class="section-title">Catálogos de habitaciones y reservas</h3>
      <div class="form-grid-2" style="margin-bottom: 20px;">
        <div class="field">
          <span class="field-label">Tipos de habitación (escribe y presiona Enter)</span>
          <div id="cfg-tipos-hab-box"></div>
        </div>
        <div class="field">
          <span class="field-label">Canales de origen (escribe y presiona Enter)</span>
          <div id="cfg-origenes-box"></div>
        </div>
      </div>

      <h3 class="section-title">Medios de pago aceptados y documentos</h3>
      <div class="form-grid-2" style="margin-bottom: 18px;">
        <div class="field">
          <span class="field-label">Selecciona los medios de pago y completa sus datos</span>
          <div id="cfg-medios-box"></div>
        </div>
        <div class="field">
          <label for="cfg-docs">Tipos de documento (formato: <code>id | Nombre | Regex | Ayuda</code>)</label>
          <textarea id="cfg-docs" rows="8" style="padding:10px; border:1px solid #cbd5e1; border-radius:7px; font:inherit;">${esc(docsLineas)}</textarea>
        </div>
      </div>

      <div class="form-actions">
        <button type="submit" id="btn-guardar-config">Guardar configuración</button>
      </div>
    </form>`;

  const obtenerTiposHab = initTagInput(
    el.querySelector('#cfg-tipos-hab-box'),
    cfg.tipos_habitacion ?? [],
    'Nuevo tipo + Enter',
  );
  const obtenerOrigenes = initTagInput(
    el.querySelector('#cfg-origenes-box'),
    cfg.origenes_reserva ?? [],
    'Nuevo canal + Enter',
  );
  const obtenerMedios = initMediosPagoSelector(
    el.querySelector('#cfg-medios-box'),
    cfg.medios_pago ?? [],
  );

  el.querySelector('#form-config-hotel').addEventListener('submit', async e => {
    e.preventDefault();

    let medios_pago;
    try {
      medios_pago = obtenerMedios();
    } catch (err) {
      msg(err.message, false);
      return;
    }

    const tipos_habitacion = obtenerTiposHab();
    const origenes_reserva = obtenerOrigenes();

    const tipos_documento = $('#cfg-docs').value
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean)
      .map(linea => {
        const [id, nombre, patron, ayuda] = linea.split('|').map(p => p.trim());
        return { id, nombre, patron: patron || '^[A-Za-z0-9-]+$', ayuda: ayuda || '' };
      });

    const actualizada = await api('PUT', 'config', {
      hotel_nombre: $('#cfg-nombre').value.trim(),
      hotel_subtitulo: $('#cfg-subtitulo').value.trim(),
      moneda: $('#cfg-moneda').value,
      tipos_habitacion,
      origenes_reserva,
      medios_pago,
      tipos_documento,
    });

    msg('Configuración del hotel actualizada');
    state.onConfigUpdated?.(actualizada);
  });
}