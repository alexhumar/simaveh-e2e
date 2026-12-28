// Levanta la API para la suite e2e, en orden:
//   1. Recrea la base e2e vacia (docker compose down -v + up --wait), separada de la de desarrollo.
//   2. Compila la API en Release a .api-build/ (no comparte bin/ con la API de desarrollo, que puede estar corriendo).
//   3. La ejecuta en http://localhost:<E2E_API_PORT>, apuntando a la base e2e. Al iniciar, la API aplica las
//      migraciones, siembra los catalogos y crea la cuenta admin/admin.
// Playwright lo arranca como webServer y espera a que responda /version.
import 'dotenv/config';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirApi = path.resolve(raiz, process.env.SIMAVEH_API_DIR ?? '../simaveh');
const puertoDb = process.env.E2E_DB_PORT ?? '55432';
const puertoApi = process.env.E2E_API_PORT ?? '5180';
const compose = path.join(raiz, 'docker', 'compose.e2e.yaml');
const salida = path.join(raiz, '.api-build');

function ejecutar(comando, args, opciones = {}) {
  console.log(`[e2e] ${comando} ${args.join(' ')}`);
  const r = spawnSync(comando, args, { stdio: 'inherit', ...opciones });
  if (r.status !== 0) {
    console.error(`[e2e] Fallo: ${comando} ${args.join(' ')} (codigo ${r.status ?? r.error})`);
    process.exit(1);
  }
}

const envDb = { ...process.env, E2E_DB_PORT: puertoDb };
ejecutar('docker', ['compose', '-f', compose, 'down', '-v'], { env: envDb });
ejecutar('docker', ['compose', '-f', compose, 'up', '-d', '--wait'], { env: envDb });

ejecutar('dotnet', [
  'build',
  path.join(dirApi, 'SiMaVeh.Api', 'SiMaVeh.Api.csproj'),
  '-c',
  'Release',
  '-o',
  salida,
  '--nologo',
  '-v',
  'quiet',
]);

const api = spawn('dotnet', [path.join(salida, 'SiMaVeh.Api.dll')], {
  cwd: salida,
  stdio: 'inherit',
  env: {
    ...process.env,
    ASPNETCORE_ENVIRONMENT: 'Development',
    ASPNETCORE_URLS: `http://localhost:${puertoApi}`,
    ConnectionStrings__DefaultConnection: `Host=localhost;Port=${puertoDb};Database=simaveh;Username=simaveh-usr;Password=simaveh`,
    // La suite inicia sesion muchas veces: el limite real (10 por minuto por IP) la frenaria.
    LimiteLogin__Intentos: '100000',
    // Las sesiones compartidas de "setup" (admin y usuario) las usan muchos contextos a la vez con el mismo token de
    // refresco: si el de acceso venciera durante la suite, renovarlas en paralelo cortaria la sesion (el reuso de un
    // token ya canjeado revoca la cadena). Los tests de renovacion simulan el vencimiento en el localStorage.
    Jwt__MinutosExpiracion: '240',
  },
});

const terminar = () => api.kill();
process.on('SIGINT', terminar);
process.on('SIGTERM', terminar);
api.on('exit', (codigo) => process.exit(codigo ?? 0));
