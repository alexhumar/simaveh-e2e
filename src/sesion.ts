import type { Browser, BrowserContext, Page } from '@playwright/test';
import { CLAVE_SESION, URL_UI } from './entorno';
import type { RespuestaLogin } from './api/cliente';

/** Opciones de contexto iguales a las de playwright.config.ts, para los contextos que crean los tests. */
export const OPCIONES_CONTEXTO = {
  baseURL: URL_UI,
  locale: 'es-AR',
  timezoneId: 'America/Argentina/Buenos_Aires',
} as const;

/** storageState con la sesion guardada como la guarda el front (localStorage `simaveh.sesion`). */
export function estadoConSesion(sesion: Pick<RespuestaLogin, 'token' | 'expiraEn'>) {
  return {
    cookies: [],
    origins: [
      {
        origin: URL_UI,
        localStorage: [
          { name: CLAVE_SESION, value: JSON.stringify({ token: sesion.token, expiraEn: sesion.expiraEn }) },
        ],
      },
    ],
  };
}

/** Contexto nuevo (aislado) con la sesion de una cuenta ya iniciada. */
export async function contextoConSesion(browser: Browser, sesion: RespuestaLogin): Promise<BrowserContext> {
  return browser.newContext({ ...OPCIONES_CONTEXTO, storageState: estadoConSesion(sesion) });
}

/** Pagina nueva con la sesion de una cuenta. El llamador cierra su contexto (`page.context().close()`). */
export async function paginaConSesion(browser: Browser, sesion: RespuestaLogin): Promise<Page> {
  return (await contextoConSesion(browser, sesion)).newPage();
}

/** Sesion guardada en el localStorage de una pagina (null si no hay). */
export async function sesionGuardada(page: Page): Promise<{ token: string; expiraEn: string } | null> {
  return page.evaluate((clave) => JSON.parse(localStorage.getItem(clave) ?? 'null'), CLAVE_SESION);
}
