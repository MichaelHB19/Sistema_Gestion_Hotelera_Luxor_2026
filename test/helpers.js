import { openDb, seed } from '../src/db.js';
import { createApp } from '../src/server.js';

export async function crearEntornoPrueba() {
  const db = openDb(':memory:');
  seed(db);
  const srv = createApp(db);
  await new Promise(r => srv.listen(0, r));
  const base = 'http://localhost:' + srv.address().port;

  const call = async (m, p, b, t) => {
    const r = await fetch(base + '/api/' + p, {
      method: m,
      headers: {
        'content-type': 'application/json',
        ...(t ? { authorization: 'Bearer ' + t } : {}),
      },
      body: b ? JSON.stringify(b) : undefined,
    });
    return { s: r.status, d: r.status === 204 ? null : await r.json() };
  };

  const tk = {};
  for (const [k, u, p] of [['admin', 'admin', 'admin123'], ['rec', 'recepcion', 'recepcion123']]) {
    tk[k] = (await call('POST', 'login', { usuario: u, password: p })).d.token;
  }

  return { srv, tk, call };
}