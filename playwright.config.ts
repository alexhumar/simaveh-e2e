import { defineConfig, devices } from '@playwright/test';
import { PUERTO_API, SESION_ADMIN, SESION_USUARIO, URL_API, URL_UI } from './src/entorno';
import { OPCIONES_CONTEXTO } from './src/sesion';
import {
  IGNORAR_VERSIONES,
  describirPar,
  incompatibilidades,
  mensajeIncompatible,
  versionApiFuente,
  versionUi,
  versionesDeclaradas,
} from './src/versiones';

// Compatibilidad declarada en package.json (specs/versionado.md). Se verifica sobre el codigo fuente antes de levantar
// el entorno, para abortar sin esperar la compilacion; el proyecto "versiones" la vuelve a verificar contra lo que corre.
const declaracion = versionesDeclaradas();
const fuentes = { api: versionApiFuente(), ui: versionUi() };
const problemas = incompatibilidades(fuentes, declaracion);
if (problemas.length > 0 && !IGNORAR_VERSIONES) throw new Error(mensajeIncompatible(problemas, declaracion));
if (process.env.TEST_WORKER_INDEX === undefined) {
  // Solo en el proceso principal (los workers tambien cargan la config), y por stderr para no mezclarse con
  // reporters que escriben en stdout (json, junit).
  console.error(
    `Tests e2e ${declaracion.version} · ${describirPar(fuentes)} (compatibles: ${describirPar(declaracion.compatibilidad)})`,
  );
  if (problemas.length > 0) {
    console.warn(`ADVERTENCIA (E2E_IGNORAR_VERSIONES): ${mensajeIncompatible(problemas, declaracion)}`);
  }
}

/**
 * Suite e2e de SiMaVeh. Levanta su propio entorno aislado (ver scripts/):
 *   - PostgreSQL e2e en Docker (recreado vacio en cada corrida) + la API compilada desde ../simaveh.
 *   - El front (Vite) desde ../simaveh-ui, con el proxy apuntando a esa API.
 * Proyectos:
 *   - versiones: verifica que la API y la UI que corren sean compatibles con esta version de los tests.
 *   - setup: crea las cuentas e2e-admin / e2e-usuario, guarda sus sesiones y el dataset base.
 *   - sin-sesion: pantallas sin sesion (login, redirecciones).
 *   - admin: todo con la sesion de e2e-admin (Administrador).
 *   - usuario: todo con la sesion de e2e-usuario (rol Usuario).
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: Number(process.env.E2E_WORKERS ?? 4),
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  // Queda en el reporte HTML: contra que par de versiones corrio.
  metadata: {
    'Tests e2e': declaracion.version,
    API: fuentes.api,
    UI: fuentes.ui,
    Compatibilidad: describirPar(declaracion.compatibilidad),
  },
  use: {
    ...OPCIONES_CONTEXTO,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10_000,
  },
  projects: [
    { name: 'versiones', testMatch: /versiones\.setup\.ts/ },
    { name: 'setup', testMatch: /auth\.setup\.ts/, dependencies: ['versiones'] },
    {
      name: 'sin-sesion',
      testMatch: /sin-sesion\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], ...OPCIONES_CONTEXTO },
      dependencies: ['setup'],
    },
    {
      name: 'admin',
      testMatch: /admin\/.*\.spec\.ts/,
      testIgnore: /escrituras\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], ...OPCIONES_CONTEXTO, storageState: SESION_ADMIN },
      dependencies: ['setup'],
    },
    // El CRUD guiado por datos crea y borra registros de catalogos (provincias, localidades, ...) que los tests de
    // listado usan como datos estables: corre despues de "admin".
    {
      name: 'admin-escrituras',
      testMatch: /admin\/crud\/escrituras\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], ...OPCIONES_CONTEXTO, storageState: SESION_ADMIN },
      dependencies: ['admin'],
    },
    {
      name: 'usuario',
      testMatch: /usuario\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], ...OPCIONES_CONTEXTO, storageState: SESION_USUARIO },
      dependencies: ['setup'],
    },
  ],
  webServer: [
    {
      command: 'node scripts/iniciar-api.mjs',
      url: `${URL_API}/version`,
      timeout: 300_000,
      reuseExistingServer: !!process.env.E2E_REUSAR_ENTORNO,
      stdout: 'ignore',
      stderr: 'pipe',
      name: `API (puerto ${PUERTO_API})`,
    },
    {
      command: 'node scripts/iniciar-ui.mjs',
      url: URL_UI,
      timeout: 180_000,
      reuseExistingServer: !!process.env.E2E_REUSAR_ENTORNO,
      stdout: 'ignore',
      stderr: 'pipe',
      name: 'UI',
    },
  ],
});
