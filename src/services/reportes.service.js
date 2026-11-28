import { bad } from '../errors.js';
import { esFecha } from './helpers.js';

export function createReportesService({ get, all, conSaldo }) {
  const reportes = {
    saldos: () => all("SELECT * FROM reservas WHERE estado IN ('Confirmada','Concluida')")
      .map(conSaldo)
      .filter(r => r.saldo > 0),
    financiero({ desde, hasta }) {
      if (!esFecha(desde) || !esFecha(hasta)) throw bad('Rango inválido (desde/hasta AAAA-MM-DD)');
      const porMedio = all(
        'SELECT medio, SUM(monto) total, COUNT(*) n FROM pagos WHERE date(creado) BETWEEN ? AND ? GROUP BY medio',
        desde,
        hasta,
      );
      return { desde, hasta, porMedio, total: porMedio.reduce((a, m) => a + m.total, 0) };
    },
    estadisticas() {
      const total = get('SELECT COUNT(*) c FROM habitaciones').c;
      const ocupadas = get("SELECT COUNT(*) c FROM habitaciones WHERE estado='Ocupada'").c;
      return {
        habitaciones: total,
        ocupadas,
        ocupacion: total ? +(ocupadas / total * 100).toFixed(1) : 0,
        entradas_hoy: get("SELECT COUNT(*) c FROM reservas WHERE entrada=date('now') AND estado IN ('Pendiente','Confirmada')").c,
        dinero_acumulado: get('SELECT COALESCE(SUM(monto),0) s FROM pagos').s,
        cuentas_pendientes: reportes.saldos().reduce((a, r) => a + r.saldo, 0),
      };
    },
  };

  return reportes;
}