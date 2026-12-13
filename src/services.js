import { createDbHelpers } from './services/helpers.js';
import { createConfigService } from './services/config.service.js';
import { createAuthService } from './services/auth.service.js';
import { createHuespedesService } from './services/huespedes.service.js';
import { createHabitacionesService } from './services/habitaciones.service.js';
import { createReservasService } from './services/reservas.service.js';
import { createEstanciasService } from './services/estancias.service.js';
import { createPagosService } from './services/pagos.service.js';
import { createReportesService } from './services/reportes.service.js';
import { createUsuariosService } from './services/usuarios.service.js';

export function createServices(db) {
  const h = createDbHelpers(db);
  const config = createConfigService(db, h);
  const auth = createAuthService(h);
  const huespedes = createHuespedesService(db, h, config);
  const habitaciones = createHabitacionesService(db, h, config);
  const reservas = createReservasService(db, h, config);
  const estancias = createEstanciasService(db, h, reservas, config);
  const pagos = createPagosService(db, h, reservas, config);
  const reportes = createReportesService(h);
  const usuarios = createUsuariosService(db, h, auth.sesiones);

  return { config, auth, huespedes, habitaciones, reservas, estancias, pagos, reportes, usuarios };
}