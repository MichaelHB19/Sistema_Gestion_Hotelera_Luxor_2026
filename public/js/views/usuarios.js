import { api, esRecep, esc, msg, table, form, state } from '../api.js';

export async function renderUsuarios(el) {
  const [us, b] = await Promise.all([api('GET', 'usuarios'), api('GET', 'bitacora')]);

  el.innerHTML = `<div class="card"><h2>Usuarios y roles</h2>
    ${!esRecep() ? `<div>
      <input id="nombre" placeholder="Nombre">
      <input id="usuario" placeholder="Usuario">
      <input id="password" type="password" placeholder="Contraseña (8+)">
      <select id="rol"><option>recepcionista<option>administrador</select>
      <button id="btn-crear-usuario">Crear</button>
    </div>` : ''}
    ${table([
      ['Usuario', r => esc(r.usuario)],
      ['Nombre', r => esc(r.nombre)],
      ['Rol', r => esc(r.rol)],
      ['', r => !esRecep() ? `<button class="red" data-del="${r.id}">Eliminar</button>` : ''],
    ], us)}
  </div>
  <div class="card"><h2>Bitácora</h2>${table([
    ['Fecha', r => esc(r.fecha)],
    ['Usuario', r => esc(r.usuario)],
    ['Acción', r => esc(r.accion)],
    ['Detalle', r => esc(r.detalle)],
  ], b)}</div>`;

  el.querySelector('#btn-crear-usuario')?.addEventListener('click', async () => {
    await api('POST', 'usuarios', form(['nombre', 'usuario', 'password', 'rol']));
    msg('Guardado');
    state.onRefresh();
  });

  el.addEventListener('click', async e => {
    const id = e.target.dataset.del;
    if (!id || !confirm('¿Eliminar?')) return;
    await api('DELETE', `usuarios/${id}`);
    state.onRefresh();
  });
}