import { api, esRecep, esc, msg, table, form, state } from '../api.js';

const badgeRol = rol => {
  const esAdmin = String(rol ?? '').toLowerCase() === 'administrador';
  return `<span class="badge-status ${esAdmin ? 'badge-admin' : 'badge-recep'}">${esc(rol)}</span>`;
};

export async function renderUsuarios(el) {
  const [us, b] = await Promise.all([api('GET', 'usuarios'), api('GET', 'bitacora')]);

  const tablaBitacora = items => items.length
    ? table([
      ['Fecha', r => `<span style="white-space:nowrap; color:#475569;">${esc(r.fecha)}</span>`],
      ['Usuario', r => `<strong>${esc(r.usuario)}</strong>`],
      ['Acción', r => `<span class="code-tag">${esc(r.accion)}</span>`],
      ['Detalle', r => esc(r.detalle)],
    ], items)
    : 'No hay eventos que coincidan con el filtro.';

  el.innerHTML = `
    <div class="page-header">
      <h2>Usuarios y Auditoría</h2>
      <p>Administra las cuentas del personal, permisos por rol y el registro histórico de operaciones.</p>
    </div>

    ${!esRecep() ? `<section class="card">
      <h3 class="section-title">Registrar nuevo usuario</h3>
      <div class="form-grid-3">
        <div class="field">
          <label for="nombre">Nombre completo</label>
          <input id="nombre" placeholder="Ej. Carlos Díaz">
        </div>
        <div class="field">
          <label for="cargo">Cargo / Puesto</label>
          <input id="cargo" placeholder="Ej. Recepcionista noche, Gerente...">
        </div>
        <div class="field">
          <label for="usuario">Usuario de acceso</label>
          <input id="usuario" placeholder="Usuario">
        </div>
        <div class="field">
          <label for="password">Contraseña</label>
          <input id="password" type="password" placeholder="Contraseña (8+)">
        </div>
        <div class="field">
          <label for="rol">Nivel de permisos</label>
          <select id="rol">
            <option value="recepcionista">Operativo (Recepción y reservas)</option>
            <option value="administrador">Administrador (Acceso total)</option>
          </select>
        </div>
        <div class="form-actions">
          <button id="btn-crear-usuario">Crear</button>
        </div>
      </div>
    </section>` : ''}

    <section class="card">
      <h3 class="section-title">Usuarios y cargos</h3>
      <div class="results-box">
        ${table([
          ['Usuario', r => `<strong>${esc(r.usuario)}</strong>`],
          ['Nombre', r => esc(r.nombre)],
          ['Cargo', r => esc(r.cargo || (r.rol === 'administrador' ? 'Administrador' : 'Recepcionista'))],
          ['Permisos', r => badgeRol(r.rol)],
          ['Acciones', r => !esRecep() ? `<button class="red" data-del="${r.id}">Eliminar</button>` : ''],
        ], us)}
      </div>
    </section>

    <section class="card">
      <h3 class="section-title">Bitácora de auditoría</h3>
      <div class="search-bar">
        <div class="field search-main">
          <label for="filtro-bitacora">Filtrar eventos</label>
          <input id="filtro-bitacora" type="search" placeholder="Filtrar por usuario, acción o detalle...">
        </div>
      </div>
      <p id="contador-bitacora" class="status-line">${b.length} ${b.length === 1 ? 'evento registrado' : 'eventos registrados'}</p>
      <div id="lista-bitacora" class="results-box table-scroll">
        ${tablaBitacora(b)}
      </div>
    </section>`;

  const filtroBitacora = el.querySelector('#filtro-bitacora');
  const listaBitacora = el.querySelector('#lista-bitacora');
  const contadorBitacora = el.querySelector('#contador-bitacora');

  filtroBitacora?.addEventListener('input', () => {
    const q = filtroBitacora.value.trim().toLowerCase();
    const filtrados = q
      ? b.filter(r =>
        String(r.usuario ?? '').toLowerCase().includes(q)
        || String(r.accion ?? '').toLowerCase().includes(q)
        || String(r.detalle ?? '').toLowerCase().includes(q)
        || String(r.fecha ?? '').toLowerCase().includes(q))
      : b;
    contadorBitacora.textContent = `${filtrados.length} de ${b.length} eventos`;
    listaBitacora.innerHTML = tablaBitacora(filtrados);
  });

  el.querySelector('#btn-crear-usuario')?.addEventListener('click', async () => {
    await api('POST', 'usuarios', form(['nombre', 'cargo', 'usuario', 'password', 'rol']));
    msg('Guardado');
    state.onRefresh();
  });

  el.addEventListener('click', async e => {
    const id = e.target.dataset.del;
    const usuario = e.target.closest('tr')?.cells[0]?.textContent.trim();
    if (!id || !confirm(`¿Eliminar la cuenta${usuario ? ` "${usuario}"` : ''}? La persona ya no podrá ingresar al sistema.`)) return;
    await api('DELETE', `usuarios/${id}`);
    msg('Usuario eliminado');
    state.onRefresh();
  });
}