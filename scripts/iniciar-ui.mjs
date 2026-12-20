// Levanta el front en modo desarrollo para la suite e2e, con el proxy apuntando a la API e2e.
// Usa el cliente generado que ya esta en simaveh-ui (no corre api:gen).
//   - UI 0.8 y 0.9 (Angular): `ng serve`, destino del proxy en API_PROXY_TARGET (proxy.conf.mjs).
//   - Las demas (React hasta la 0.7, Vue en la 0.10): `vite`, destino del proxy en VITE_API_PROXY_TARGET.
import 'dotenv/config';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirUi = path.resolve(raiz, process.env.SIMAVEH_UI_DIR ?? '../simaveh-ui');
const puertoUi = process.env.E2E_UI_PORT ?? '5174';
const destinoApi = `http://localhost:${process.env.E2E_API_PORT ?? '5180'}`;

const angular = existsSync(path.join(dirUi, 'angular.json'));
const [script, argumentos, env] = angular
  ? [
      path.join(dirUi, 'node_modules', '@angular', 'cli', 'bin', 'ng.js'),
      ['serve', '--port', puertoUi, '--no-open', '--no-hmr', '--no-live-reload'],
      { API_PROXY_TARGET: destinoApi, NG_CLI_ANALYTICS: 'false' },
    ]
  : [
      path.join(dirUi, 'node_modules', 'vite', 'bin', 'vite.js'),
      ['--port', puertoUi, '--strictPort'],
      { VITE_API_PROXY_TARGET: destinoApi, VITE_API_BASE_URL: '' },
    ];

const servidor = spawn(process.execPath, [script, ...argumentos], {
  cwd: dirUi,
  stdio: 'inherit',
  env: { ...process.env, ...env },
});

const terminar = () => servidor.kill();
process.on('SIGINT', terminar);
process.on('SIGTERM', terminar);
servidor.on('exit', (codigo) => process.exit(codigo ?? 0));
