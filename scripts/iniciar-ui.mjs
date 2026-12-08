// Levanta el front (Vite en modo desarrollo) para la suite e2e, con el proxy apuntando a la API e2e.
// Usa el cliente generado que ya esta en simaveh-ui (no corre api:gen).
import 'dotenv/config';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirUi = path.resolve(raiz, process.env.SIMAVEH_UI_DIR ?? '../simaveh-ui');
const puertoUi = process.env.E2E_UI_PORT ?? '5174';
const puertoApi = process.env.E2E_API_PORT ?? '5180';

const vite = spawn(
  process.execPath,
  [path.join(dirUi, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', puertoUi, '--strictPort'],
  {
    cwd: dirUi,
    stdio: 'inherit',
    env: { ...process.env, VITE_API_PROXY_TARGET: `http://localhost:${puertoApi}`, VITE_API_BASE_URL: '' },
  },
);

const terminar = () => vite.kill();
process.on('SIGINT', terminar);
process.on('SIGTERM', terminar);
vite.on('exit', (codigo) => process.exit(codigo ?? 0));
