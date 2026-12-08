import { defineConfig, devices } from '@playwright/test';
import { PUERTO_API, SESION_ADMIN, SESION_USUARIO, URL_API, URL_UI } from './src/entorno';
import { OPCIONES_CONTEXTO } from './src/sesion';

/**
 * Suite e2e de SiMaVeh. Levanta su propio entorno aislado (ver scripts/):
 *   - PostgreSQL e2e en Docker (recreado vacio en cada corrida) + la API compilada desde ../simaveh.
 *   - El front (Vite) desde ../simaveh-ui, con el proxy apuntando a esa API.
 * Proyectos:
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
  use: {
    ...OPCIONES_CONTEXTO,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10_000,
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'sin-sesion',
      testMatch: /sin-sesion\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], ...OPCIONES_CONTEXTO },
      dependencies: ['setup'],
    },
    {
      name: 'admin',
      testMatch: /admin\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], ...OPCIONES_CONTEXTO, storageState: SESION_ADMIN },
      dependencies: ['setup'],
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
      timeout: 120_000,
      reuseExistingServer: !!process.env.E2E_REUSAR_ENTORNO,
      stdout: 'ignore',
      stderr: 'pipe',
      name: 'UI',
    },
  ],
});
