import type { Browser, BrowserContext, Page } from '@playwright/test';
import { CLAVE_SESION, URL_UI } from './entorno';
import type { RespuestaLogin } from './api/cliente';

/** Opciones de contexto iguales a las de playwright.config.ts, para los contextos que crean los tests. */
export const OPCIONES_CONTEXTO = {
  baseURL: URL_UI,
  locale: 'es-AR',
  timezoneId: 'America/Argentina/Buenos_Aires',
} as const;

/** Sesion como la guarda el front (simaveh-ui/src/core/auth/session.ts, desde la UI 0.15.0). */
export interface SesionGuardada {
  token: string;
  expiraEn: string;
  tokenRefresco: string;
  tokenRefrescoExpiraEn: string;
  cuentaId: number;
}

/** La sesion que guarda el front para una respuesta de login. */
export const sesionDe = (sesion: RespuestaLogin): SesionGuardada => ({
  token: sesion.token,
  expiraEn: sesion.expiraEn,
  tokenRefresco: sesion.tokenRefresco,
  tokenRefrescoExpiraEn: sesion.tokenRefrescoExpiraEn,
  cuentaId: sesion.cuenta.id,
});

/** storageState con una sesion guardada (localStorage `simaveh.sesion`). */
export function estadoConSesion(sesion: RespuestaLogin | SesionGuardada) {
  const guardada = 'cuenta' in sesion ? sesionDe(sesion) : sesion;
  return {
    cookies: [],
    origins: [{ origin: URL_UI, localStorage: [{ name: CLAVE_SESION, value: JSON.stringify(guardada) }] }],
  };
}

/** Contexto nuevo (aislado) con la sesion de una cuenta ya iniciada. */
export async function contextoConSesion(
  browser: Browser,
  sesion: RespuestaLogin | SesionGuardada,
): Promise<BrowserContext> {
  return browser.newContext({ ...OPCIONES_CONTEXTO, storageState: estadoConSesion(sesion) });
}

/** Pagina nueva con la sesion de una cuenta. El llamador cierra su contexto (`page.context().close()`). */
export async function paginaConSesion(browser: Browser, sesion: RespuestaLogin | SesionGuardada): Promise<Page> {
  return (await contextoConSesion(browser, sesion)).newPage();
}

/** Sesion guardada en el localStorage de una pagina (null si no hay). */
export async function sesionGuardada(page: Page): Promise<SesionGuardada | null> {
  return page.evaluate((clave) => JSON.parse(localStorage.getItem(clave) ?? 'null'), CLAVE_SESION);
}
