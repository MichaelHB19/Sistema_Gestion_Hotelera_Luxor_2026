import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join, normalize } from 'node:path';
import { openDb, seed, respaldar, programarRespaldo } from './db.js';
import { createServices } from './services.js';
import { createApiHandler } from './routes/api.routes.js';
import { AppError } from './errors.js';

const PUBLIC = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };

export function createApp(db) {
  const S = createServices(db);
  const handleApi = createApiHandler(S);

  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
      const f = normalize(url.pathname === '/' ? '/index.html' : url.pathname);
      if (f.includes('..')) throw new AppError(404, 'No encontrado');
      const data = await readFile(join(PUBLIC, f)).catch(() => {
        throw new AppError(404, 'No encontrado');
      });
      res.writeHead(200, { 'content-type': TIPOS[extname(f)] ?? 'application/octet-stream' });
      res.end(data);
    } catch (e) {
      const st = e instanceof AppError ? e.status : 500;
      if (st === 500) console.error(e);
      res.writeHead(st, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: st === 500 ? 'Error interno' : e.message }));
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const db = openDb();
  seed(db);
  programarRespaldo(db);
  const port = process.env.PORT || 3000;
  createApp(db).listen(port, () => console.log(`Luxor PMS en http://localhost:${port}`));
  if (process.argv.includes('--respaldo')) console.log('Respaldo:', respaldar(db));
}