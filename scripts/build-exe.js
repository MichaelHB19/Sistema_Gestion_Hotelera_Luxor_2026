import { execSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const BUILD_DIR = 'build';
const DIST_DIR = 'dist';
const OUT_EXE = join(DIST_DIR, 'SistemaHotelero.exe');

rmSync(BUILD_DIR, { recursive: true, force: true });
mkdirSync(BUILD_DIR, { recursive: true });
mkdirSync(DIST_DIR, { recursive: true });

// 1. Empaquetar todo src/ en un solo archivo CJS
console.log('1/4 Empaquetando código fuente...');
execSync(
  `npx --yes esbuild src/server.js --bundle --platform=node --format=cjs --outfile=${join(BUILD_DIR, 'app.cjs')} --external:node:sqlite --external:node:sea`,
  { stdio: 'inherit' },
);

// 2. Recolectar todos los archivos de public/ como assets incrustados
console.log('2/4 Preparando interfaz web incrustada...');
const assets = {};
function recorrer(dir) {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) recorrer(ruta);
    else assets[relative('public', ruta).replace(/\\/g, '/')] = ruta.replace(/\\/g, '/');
  }
}
recorrer('public');

const seaConfig = {
  main: `${BUILD_DIR}/app.cjs`,
  output: `${BUILD_DIR}/sea-prep.blob`,
  disableExperimentalSEAWarning: true,
  assets,
};
writeFileSync(join(BUILD_DIR, 'sea-config.json'), JSON.stringify(seaConfig, null, 2));

// 3. Generar el blob SEA y copiar el binario de Node
console.log('3/4 Generando binario SEA...');
execSync(`node --experimental-sea-config ${join(BUILD_DIR, 'sea-config.json')}`, { stdio: 'inherit' });
copyFileSync(process.execPath, OUT_EXE);

// 4. Inyectar la aplicación dentro del .exe
console.log('4/4 Inyectando aplicación en SistemaHotelero.exe...');
execSync(
  `npx --yes postject "${OUT_EXE}" NODE_SEA_BLOB "${join(BUILD_DIR, 'sea-prep.blob')}" --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2`,
  { stdio: 'inherit' },
);

rmSync(BUILD_DIR, { recursive: true, force: true });
console.log(`\nListo: ${OUT_EXE} generado correctamente.`);