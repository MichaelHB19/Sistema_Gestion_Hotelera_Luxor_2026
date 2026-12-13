import { AppError } from '../errors.js';
import { autenticarYAutorizar } from '../middlewares/auth.js';

export function createApiHandler(S) {
  const rutas = [
    ['GET', 'config', () => S.config.obtener()],
    ['PUT', 'config', c => S.config.actualizar(c.b, c.u)],
    ['GET', 'huespedes', c => S.huespedes.listar(c.q)],
    ['GET', 'huespedes/consulta', c => S.huespedes.consultar(c.q)],
    ['GET', 'huespedes/:id', c => S.huespedes.obtener(+c.p.id)],
    ['POST', 'huespedes', c => S.huespedes.crear(c.b, c.u)],
    ['PUT', 'huespedes/:id', c => S.huespedes.editar(+c.p.id, c.b, c.u)],
    ['GET', 'huespedes/:id/historial', c => S.huespedes.historial(+c.p.id)],
    ['GET', 'habitaciones', c => S.habitaciones.listar(c.q)],
    ['GET', 'habitaciones/libres', c => S.habitaciones.libres(c.q)],
    ['POST', 'habitaciones', c => S.habitaciones.crear(c.b, c.u)],
    ['PUT', 'habitaciones/:id', c => S.habitaciones.editar(+c.p.id, c.b, c.u)],
    ['PUT', 'habitaciones/:id/estado', c => S.habitaciones.estado(+c.p.id, c.b.estado, c.u)],
    ['DELETE', 'habitaciones/:id', c => S.habitaciones.eliminar(+c.p.id, c.u)],
    ['GET', 'reservas', c => S.reservas.listar(c.q)],
    ['GET', 'reservas/:id', c => S.reservas.obtener(+c.p.id)],
    ['POST', 'reservas', c => S.reservas.crear(c.b, c.u)],
    ['PUT', 'reservas/:id', c => S.reservas.editar(+c.p.id, c.b, c.u)],
    ['POST', 'reservas/:id/confirmar', c => S.reservas.confirmar(+c.p.id, c.u)],
    ['POST', 'reservas/:id/cancelar', c => S.reservas.cancelar(+c.p.id, c.u)],
    ['POST', 'checkin/:id', c => S.estancias.checkIn(+c.p.id, c.u)],
    ['POST', 'checkout/:id', c => S.estancias.checkOut(+c.p.id, c.u)],
    ['GET', 'pagos', c => S.pagos.consultar(c.q)],
    ['GET', 'pagos/reserva/:id', c => S.pagos.listar(+c.p.id)],
    ['POST', 'pagos/reserva/:id', c => S.pagos.registrar(+c.p.id, c.b, c.u)],
    ['DELETE', 'pagos/:id', c => S.pagos.eliminar(+c.p.id, c.u)],
    ['GET', 'reportes/saldos', () => S.reportes.saldos()],
    ['GET', 'reportes/financiero', c => S.reportes.financiero(c.q)],
    ['GET', 'estadisticas', () => S.reportes.estadisticas()],
    ['GET', 'usuarios', () => S.usuarios.listar()],
    ['POST', 'usuarios', c => S.usuarios.crear(c.b, c.u)],
    ['PUT', 'usuarios/:id/rol', c => S.usuarios.rol(+c.p.id, c.b.rol, c.u)],
    ['DELETE', 'usuarios/:id', c => S.usuarios.eliminar(+c.p.id, c.u)],
    ['GET', 'bitacora', () => S.usuarios.bitacora()],
  ].map(([m, patron, h]) => [m, new RegExp('^' + patron.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), h]);

  return async function handleApi(req, res, url) {
    const ruta = url.pathname.replace(/^\/api\//, '');
    const json = (st, o) => {
      res.writeHead(st, { 'content-type': 'application/json' });
      res.end(JSON.stringify(o ?? {}));
    };

    const body = await new Promise((ok, ko) => {
      let d = '';
      req.on('data', x => {
        d += x;
        if (d.length > 1e6) {
          req.destroy();
          ko(new AppError(413, 'Cuerpo muy grande'));
        }
      });
      req.on('end', () => {
        try {
          ok(d ? JSON.parse(d) : {});
        } catch {
          ko(new AppError(400, 'JSON inválido'));
        }
      });
    });

    // Rutas públicas (antes de autenticación)
    if (ruta === 'config/publica' && req.method === 'GET') return json(200, S.config.obtenerPublica());
    if (ruta === 'config/inicial' && req.method === 'POST') return json(201, S.config.inicializar(body));
    if (ruta === 'login' && req.method === 'POST') return json(200, S.auth.login(body));

    const { u, token } = autenticarYAutorizar(S.auth, req, ruta);
    if (ruta === 'logout' && req.method === 'POST') {
      S.auth.logout(token);
      return json(200, {});
    }
    if (ruta === 'yo') return json(200, u);

    for (const [m, re, h] of rutas) {
      const x = m === req.method && re.exec(ruta);
      if (x) {
        const r = h({ p: x.groups ?? {}, q: Object.fromEntries(url.searchParams), b: body, u });
        return r === undefined ? json(204) : json(req.method === 'POST' ? 201 : 200, r);
      }
    }
    throw new AppError(404, 'Ruta no encontrada');
  };
}