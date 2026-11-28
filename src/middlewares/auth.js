import { AppError, forbidden } from '../errors.js';

// Permisos: administrador = consulta (GET) + gestión de usuarios; recepcionista = operación completa + consulta de usuarios/bitácora.
export function permitido(rol, metodo, ruta) {
  const esUsuarios = ruta === 'usuarios' || ruta.startsWith('usuarios/');
  if (rol === 'administrador') return metodo === 'GET' || esUsuarios;
  if (rol === 'recepcionista') return metodo === 'GET' || !esUsuarios;
  return false;
}

export function autenticarYAutorizar(authService, req, ruta) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const u = authService.sesion(token);
  if (!u) throw new AppError(401, 'No autenticado');
  if (ruta !== 'logout' && ruta !== 'yo' && !permitido(u.rol, req.method, ruta)) {
    throw forbidden('Sin permiso para esta operación');
  }
  return { u, token };
}