import { $, api, puedeOperar, esc, msg, table, form, obtenerMapaDocumentos } from '../api.js';

export async function renderHuespedes(el) {
  const tiposDocumento = obtenerMapaDocumentos();
  const opcionesDocumento = Object.entries(tiposDocumento)
    .map(([tipo, etiqueta]) => `<option value="${tipo}">${esc(etiqueta)}</option>`).join('');

  const tablaH = hs => table([
    ['Nombres', r => esc(r.nombres)],
    ['Apellidos', r => esc(r.apellidos ?? 'Sin registrar')],
    ['Tipo de documento', r => esc(tiposDocumento[r.tipo_documento] ?? 'Sin tipo registrado')],
    ['Documento de Identidad', r => esc(r.documento)],
    ['Departamento', r => esc(r.procedencia)],
    ['Contacto', r => esc(r.contacto)],
    ['Acciones', r => `<button class="sec" data-detalle-huesped="${r.id}">Ver ficha</button>
      <button class="sec" data-hist="${r.id}">Historial</button>
      ${puedeOperar() ? `<button class="sec" data-editar-huesped="${r.id}">Editar</button>` : ''}`],
  ], hs);

  let huespedes = [];
  el.innerHTML = `
    <div class="page-header">
      <h2>Huéspedes</h2>
      <p>Registra nuevos clientes o consulta su ficha de contacto e historial de estancias.</p>
    </div>

    ${puedeOperar() ? `<section class="card">
      <h3 class="section-title">Registrar nuevo huésped</h3>
      <div class="form-grid-3">
        <div class="field">
          <label for="nombres">Nombres</label>
          <input id="nombres" placeholder="Nombres">
        </div>
        <div class="field">
          <label for="apellidos">Apellidos</label>
          <input id="apellidos" aria-label="Apellidos" placeholder="Apellidos">
        </div>
        <div class="field">
          <label for="procedencia">Departamento</label>
          <input id="procedencia" placeholder="Departamento">
        </div>
        <div class="field">
          <label for="tipo_documento">Tipo de documento</label>
          <select id="tipo_documento"><option value="">Seleccionar</option>${opcionesDocumento}</select>
        </div>
        <div class="field">
          <label for="documento">Documento de Identidad</label>
          <input id="documento" placeholder="Documento de Identidad">
        </div>
        <div class="field">
          <label for="contacto">Contacto</label>
          <input id="contacto" placeholder="Contacto">
        </div>
        <div class="form-actions">
          <button id="btn-crear-huesped">Registrar</button>
        </div>
      </div>
    </section>` : ''}

    <section class="card">
      <h3 class="section-title">Directorio y búsqueda</h3>
      <div class="search-bar">
        <div class="field search-main">
          <label for="busca">Criterio de búsqueda</label>
          <input id="busca" aria-label="Nombre, apellido o documento" placeholder="Nombre, apellido o documento">
        </div>
        <div class="field search-filter">
          <label for="busca-tipo-documento">Tipo de documento</label>
          <select id="busca-tipo-documento"><option value="">Todos</option>${opcionesDocumento}</select>
        </div>
        <button class="sec" id="btn-buscar-huesped">Buscar</button>
      </div>
      <div id="lista" class="results-box">Ingresa un criterio o selecciona un tipo de documento.</div>
    </section>

    <div id="detalle-huesped"></div>
    <div id="edicion-huesped"></div>
    <div id="hist"></div>`;

  const buscador = el.querySelector('#busca');
  const filtroTipo = el.querySelector('#busca-tipo-documento');
  const lista = el.querySelector('#lista');
  const panel = el.querySelector('#edicion-huesped');
  const detalle = el.querySelector('#detalle-huesped');
  let criteriosActivos;

  const mostrarResultados = async criterios => {
    const resultados = await api('GET', `huespedes/consulta?${criterios}`);
    criteriosActivos = criterios;
    huespedes = resultados;
    lista.innerHTML = resultados.length ? tablaH(resultados) : 'No se encontraron huéspedes.';
    detalle.replaceChildren();
  };

  const buscar = async () => {
    const criterio = buscador.value.trim();
    if (!criterio && !filtroTipo.value) {
      msg('Ingresa un criterio o selecciona un tipo de documento', false);
      return;
    }
    await mostrarResultados(new URLSearchParams({ criterio, tipo_documento: filtroTipo.value }));
  };

  const abrirEdicion = (huesped, boton) => {
    panel.innerHTML = `<form id="form-editar-huesped" class="card" aria-labelledby="titulo-editar-huesped">
      <h3 id="titulo-editar-huesped" class="section-title">Editar huésped</h3>
      <div class="form-grid-3">
        <div class="field"><label for="editar-tipo-documento">Tipo de documento</label><input id="editar-tipo-documento" value="${esc(tiposDocumento[huesped.tipo_documento] ?? 'Sin tipo registrado')}" readonly></div>
        <div class="field"><label for="editar-documento">Documento de identidad</label><input id="editar-documento" value="${esc(huesped.documento)}" readonly></div>
        <div class="field"><label for="editar-nombres">Nombres</label><input id="editar-nombres" name="nombres" value="${esc(huesped.nombres)}" required></div>
        <div class="field"><label for="editar-apellidos">Apellidos</label><input id="editar-apellidos" name="apellidos" value="${esc(huesped.apellidos)}"></div>
        <div class="field"><label for="editar-procedencia">Departamento</label><input id="editar-procedencia" name="procedencia" value="${esc(huesped.procedencia)}"></div>
        <div class="field"><label for="editar-contacto">Contacto</label><input id="editar-contacto" name="contacto" value="${esc(huesped.contacto)}"></div>
        <div class="form-actions">
          <button type="button" id="btn-cancelar-edicion-huesped" class="sec">Cancelar</button>
          <button type="submit" id="btn-guardar-huesped">Guardar cambios</button>
        </div>
      </div>
    </form>`;
    const editor = panel.querySelector('form');
    const guardar = editor.querySelector('#btn-guardar-huesped');
    editor.elements.nombres.focus();
    editor.querySelector('#btn-cancelar-edicion-huesped').addEventListener('click', () => {
      panel.replaceChildren();
      boton.focus();
    });
    editor.addEventListener('submit', async e => {
      e.preventDefault();
      const datos = Object.fromEntries(new FormData(editor));
      for (const campo of ['apellidos', 'procedencia', 'contacto']) {
        if (datos[campo] === (huesped[campo] ?? '')) delete datos[campo];
      }
      guardar.disabled = true;
      try {
        await api('PUT', `huespedes/${huesped.id}`, datos);
      } catch (error) {
        if (error instanceof TypeError) msg('No se pudo conectar para guardar los cambios', false);
        guardar.disabled = false;
        return;
      }
      if (!el.isConnected) return;
      if (editor.isConnected) panel.replaceChildren();
      msg('Cambios guardados');
      await mostrarResultados(criteriosActivos);
      if (!panel.firstElementChild) (lista.querySelector(`[data-editar-huesped="${huesped.id}"]`) ?? buscador).focus();
    });
  };

  $('#btn-crear-huesped')?.addEventListener('click', async () => {
    const h = await api('POST', 'huespedes', form(['nombres', 'apellidos', 'tipo_documento', 'documento', 'procedencia', 'contacto']));
    for (const campo of ['nombres', 'apellidos', 'tipo_documento', 'documento', 'procedencia', 'contacto']) {
      el.querySelector(`#${campo}`).value = '';
    }
    buscador.value = h.documento;
    filtroTipo.value = h.tipo_documento;
    await buscar();
    msg('Guardado');
  });

  $('#btn-buscar-huesped').addEventListener('click', buscar);
  buscador.addEventListener('keydown', e => { if (e.key === 'Enter') buscar(); });

  el.addEventListener('click', async e => {
    const { editarHuesped, hist, detalleHuesped } = e.target.dataset;
    if (detalleHuesped) {
      const h = await api('GET', `huespedes/${detalleHuesped}`);
      detalle.innerHTML = `<section class="card" aria-labelledby="titulo-detalle-huesped">
        <h3 id="titulo-detalle-huesped" class="section-title" tabindex="-1">Ficha del huésped</h3>
        <dl class="detail-grid">
          <div class="detail-item"><dt>Nombres</dt><dd>${esc(h.nombres)}</dd></div>
          <div class="detail-item"><dt>Apellidos</dt><dd>${esc(h.apellidos ?? 'Sin registrar')}</dd></div>
          <div class="detail-item"><dt>Documento</dt><dd>${esc(tiposDocumento[h.tipo_documento] ?? 'Sin tipo registrado')} ${esc(h.documento)}</dd></div>
          <div class="detail-item"><dt>Departamento</dt><dd>${esc(h.procedencia)}</dd></div>
          <div class="detail-item"><dt>Contacto</dt><dd>${esc(h.contacto)}</dd></div>
        </dl>
        <button class="sec" id="cerrar-detalle-huesped">Cerrar</button>
      </section>`;
      detalle.querySelector('h3').focus();
      detalle.querySelector('button').addEventListener('click', () => {
        detalle.replaceChildren();
        e.target.focus();
      });
      return;
    }
    if (editarHuesped && puedeOperar()) {
      const huesped = huespedes.find(h => h.id === Number(editarHuesped));
      if (huesped) abrirEdicion(huesped, e.target);
      return;
    }
    if (!hist) return;
    const historial = await api('GET', `huespedes/${hist}/historial`);
    const visor = el.querySelector('#hist');
    if (!visor) return;
    const porPagina = 50;
    let pagina = 0;
    visor.innerHTML = `<section class="card" aria-labelledby="titulo-historial">
      <h3 id="titulo-historial" class="section-title">Historial (3 años)</h3>
      <p id="rango-historial" role="status"></p>
      <div id="tabla-historial" data-total="${historial.length}"></div>
      <div style="margin-top: 12px; display: flex; gap: 8px;">
        <button type="button" class="sec" id="historial-anterior">Anterior</button>
        <button type="button" class="sec" id="historial-siguiente">Siguiente</button>
      </div>
    </section>`;
    const salida = visor.querySelector('#tabla-historial');
    const rango = visor.querySelector('#rango-historial');
    const anterior = visor.querySelector('#historial-anterior');
    const siguiente = visor.querySelector('#historial-siguiente');
    const actualizar = () => {
      const inicio = pagina * porPagina;
      const fin = Math.min(inicio + porPagina, historial.length);
      rango.textContent = historial.length ? `${inicio + 1}–${fin} de ${historial.length} reservas` : 'Sin reservas en el historial';
      salida.innerHTML = table([
        ['Hab.', r => esc(r.numero)],
        ['Fechas', r => `${esc(r.entrada)} → ${esc(r.salida)}`],
        ['Estado', r => esc(r.estado)],
      ], historial.slice(inicio, fin));
      anterior.disabled = pagina === 0;
      siguiente.disabled = fin >= historial.length;
    };
    anterior.addEventListener('click', () => { pagina--; actualizar(); });
    siguiente.addEventListener('click', () => { pagina++; actualizar(); });
    actualizar();
  });
}