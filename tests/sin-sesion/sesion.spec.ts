import { expect, test } from '../../src/fixtures';
import { PASSWORD_E2E } from '../../src/entorno';
import { Layout } from '../../src/paginas/layout';
import { dialogoListo, notificacion } from '../../src/paginas/controles';
import { PaginaLogin } from '../../src/paginas/login';
import { OPCIONES_CONTEXTO, paginaConSesion, sesionDe, sesionGuardada } from '../../src/sesion';
import { refrescar } from '../../src/api/cliente';
import type { Page } from '@playwright/test';

/** Codigos de las respuestas de `POST /auth/refrescar` que recibe la pagina. */
function refrescosDe(page: Page): number[] {
  const codigos: number[] = [];
  page.on('response', (r) => {
    if (new URL(r.url()).pathname === '/auth/refrescar') codigos.push(r.status());
  });
  return codigos;
}

// specs/03-sesion.md - Cierre de sesion, renovacion, varias pestañas y cambio de contraseña.
test.describe('Sesión', () => {
  test('"Cerrar sesión" borra el token y vuelve al login', async ({ browser, crearCuenta }) => {
    const { sesion, cuenta } = await crearCuenta();
    const page = await paginaConSesion(browser, sesion);
    await page.goto('/');
    const layout = new Layout(page);
    await expect(page.getByText(`Hola, ${cuenta.usuario}.`)).toBeVisible();

    const menu = await layout.abrirMenuCuenta();
    await expect(menu.getByText(`${cuenta.usuario} · Usuario`)).toBeVisible();
    await menu.getByRole('menuitem', { name: 'Cerrar sesión' }).click();

    await expect(page).toHaveURL(/\/login/);
    expect(await sesionGuardada(page)).toBeNull();
    // Para la raiz no hace falta ?volver= (el destino por defecto ya es el inicio).
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await page.context().close();
  });

  test('"Cerrar sesión" revoca el token de refresco en la API', async ({ browser, crearCuenta }) => {
    const { sesion } = await crearCuenta();
    // Control: el token de refresco de la cuenta se puede canjear. La pagina abre con la sesion renovada.
    const renovada = await refrescar(sesion.tokenRefresco);
    expect(renovada.status).toBe(200);
    const page = await paginaConSesion(browser, renovada.sesion!);
    await page.goto('/');
    await expect(page.getByText(`Hola, ${sesion.cuenta.usuario}.`)).toBeVisible();

    const revocacion = page.waitForResponse((r) => new URL(r.url()).pathname === '/auth/cerrar-sesion');
    await new Layout(page).cerrarSesion();
    expect((await revocacion).status()).toBe(204);
    await expect(page).toHaveURL(/\/login/);
    expect((await refrescar(renovada.sesion!.tokenRefresco)).status).toBe(401);
    await page.context().close();
  });

  test('con el token de acceso vencido, la sesión se renueva una sola vez y sigue', async ({
    browser,
    crearCuenta,
  }) => {
    const { sesion } = await crearCuenta();
    const page = await paginaConSesion(browser, { ...sesionDe(sesion), expiraEn: '2000-01-01T00:00:00Z' });
    const refrescos = refrescosDe(page);
    // El inicio hace varios pedidos a la vez: comparten la misma renovacion.
    await page.goto('/');
    await expect(page.getByText(`Hola, ${sesion.cuenta.usuario}.`)).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Inicio' })).toBeVisible();
    expect(refrescos).toEqual([200]);

    const nueva = (await sesionGuardada(page))!;
    expect(nueva.token).not.toBe(sesion.token);
    expect(nueva.tokenRefresco).not.toBe(sesion.tokenRefresco);
    expect(new Date(nueva.expiraEn).getTime()).toBeGreaterThan(Date.now());
    // La sesion renovada sobrevive a recargar la pagina, sin volver a renovar.
    await page.reload();
    await expect(page.getByText(`Hola, ${sesion.cuenta.usuario}.`)).toBeVisible();
    expect(refrescos).toEqual([200]);
    await page.context().close();
  });

  test('si la API rechaza el token de acceso, renueva la sesión y repite el pedido', async ({
    browser,
    crearCuenta,
  }) => {
    const { sesion } = await crearCuenta();
    const page = await paginaConSesion(browser, { ...sesionDe(sesion), token: 'token-alterado' });
    const refrescos = refrescosDe(page);
    await page.goto('/automoviles');
    await expect(page.getByRole('heading', { level: 2, name: 'Automóviles' })).toBeVisible();
    await expect(page).toHaveURL(/\/automoviles$/);
    expect(refrescos).toEqual([200]);
    expect((await sesionGuardada(page))!.token).not.toBe('token-alterado');
    await page.context().close();
  });

  test('si el token de refresco ya no vale, la sesión se cierra y va al login', async ({ browser, crearCuenta }) => {
    const { sesion } = await crearCuenta();
    // Otro cliente canjea el token de refresco (rota): el que queda en la pagina ya no vale.
    expect((await refrescar(sesion.tokenRefresco)).status).toBe(200);
    const page = await paginaConSesion(browser, { ...sesionDe(sesion), token: 'token-alterado' });
    await page.goto('/marcas');
    await expect(page).toHaveURL(/\/login\?volver=%2Fmarcas$/);
    expect(await sesionGuardada(page)).toBeNull();
    await page.context().close();
  });

  test('cerrar sesión en una pestaña la cierra en las demás', async ({ browser, crearCuenta }) => {
    const { sesion } = await crearCuenta();
    const pestana1 = await paginaConSesion(browser, sesion);
    const pestana2 = await pestana1.context().newPage();
    await pestana1.goto('/marcas');
    await pestana2.goto('/provincias');
    await expect(pestana2.getByRole('heading', { level: 2, name: 'Provincias' })).toBeVisible();

    await new Layout(pestana1).cerrarSesion();
    await expect(pestana1).toHaveURL(/\/login/);
    await expect(pestana2).toHaveURL(/\/login\?volver=%2Fprovincias$/);
    await pestana1.context().close();
  });

  test('iniciar sesión en una pestaña la abre en las demás', async ({ browser, crearCuenta }) => {
    const { cuenta, password } = await crearCuenta();
    const contexto = await browser.newContext(OPCIONES_CONTEXTO);
    const pestana1 = await contexto.newPage();
    const pestana2 = await contexto.newPage();
    await pestana1.goto('/login?volver=/marcas');
    await pestana2.goto('/login?volver=/provincias');

    await new PaginaLogin(pestana1).iniciarSesion(cuenta.usuario, password);
    await expect(pestana1).toHaveURL(/\/marcas$/);
    await expect(pestana2).toHaveURL(/\/provincias$/);
    await contexto.close();
  });

  test('cambiar la contraseña desde el aviso: valida, la cambia y no cierra la sesión', async ({
    browser,
    crearCuenta,
  }) => {
    const { sesion, password } = await crearCuenta({ debeCambiarPassword: true });
    const page = await paginaConSesion(browser, sesion);
    await page.goto('/');
    const layout = new Layout(page);
    await expect(layout.avisoCambiarPassword).toBeVisible();

    await layout.avisoCambiarPassword.getByRole('button', { name: 'Cambiar contraseña' }).click();
    const dialogo = page.getByRole('dialog', { name: 'Cambiar contraseña' });
    await dialogoListo(dialogo);
    const completar = async (actual: string, nueva: string, repetir: string) => {
      await dialogo.getByLabel('Contraseña actual').fill(actual);
      await dialogo.getByLabel('Contraseña nueva', { exact: true }).fill(nueva);
      await dialogo.getByLabel('Repetir contraseña nueva').fill(repetir);
      await dialogo.getByRole('button', { name: 'Guardar' }).click();
    };

    // Validacion del front: las nuevas no coinciden.
    await completar(password, 'nueva-clave-1', 'otra-clave-1');
    await expect(dialogo.getByText('Las contraseñas no coinciden.')).toBeVisible();

    // Politica de la API.
    await completar(password, 'corta', 'corta');
    await expect(dialogo.getByRole('alert').filter({ hasText: 'No se pudo cambiar la contraseña' })).toBeVisible();

    // Contraseña actual incorrecta.
    await completar('incorrecta-1', 'nueva-clave-1', 'nueva-clave-1');
    await expect(dialogo.getByRole('alert').filter({ hasText: 'No se pudo cambiar la contraseña' })).toBeVisible();

    const tokenAnterior = (await sesionGuardada(page))!.token;
    await completar(password, 'nueva-clave-1', 'nueva-clave-1');
    await expect(notificacion(page, 'Contraseña actualizada.')).toBeVisible();
    await expect(dialogo).toBeHidden();
    await expect(layout.avisoCambiarPassword).toBeHidden();
    expect((await sesionGuardada(page))!.token).not.toBe(tokenAnterior);

    // Sigue con sesion (el token nuevo vale) y la contraseña nueva sirve para ingresar.
    await page.reload();
    await expect(page.getByRole('heading', { level: 2, name: 'Inicio' })).toBeVisible();
    await layout.cerrarSesion();
    await new PaginaLogin(page).iniciarSesion(sesion.cuenta.usuario, 'nueva-clave-1');
    await expect(page).toHaveURL(/\/$/);
    await page.context().close();
  });

  test('cambiar la contraseña desde el menú de la cuenta', async ({ browser, crearCuenta }) => {
    const { sesion, password } = await crearCuenta();
    const page = await paginaConSesion(browser, sesion);
    await page.goto('/');
    const layout = new Layout(page);
    await expect(layout.avisoCambiarPassword).toBeHidden();
    const modal = await layout.abrirCambioPassword();
    await expect(modal.dialogo.getByText('Al menos 8 caracteres, con un número y una minúscula.')).toBeVisible();
    // Cancelar cierra sin cambiar nada.
    await modal.dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await expect(modal.dialogo).toBeHidden();

    await (await layout.abrirCambioPassword()).completar(password, `${PASSWORD_E2E}-2`);
    await expect(notificacion(page, 'Contraseña actualizada.')).toBeVisible();
    await page.context().close();
  });

  test('si un administrador bloquea la cuenta, la sesión se cierra en el próximo pedido', async ({
    browser,
    crearCuenta,
    apiAdmin,
  }) => {
    const { sesion, cuenta } = await crearCuenta();
    const page = await paginaConSesion(browser, sesion);
    await page.goto('/');
    await expect(page.getByText(`Hola, ${cuenta.usuario}.`)).toBeVisible();

    await apiAdmin.modificarCuenta(cuenta.id, { rol: 'Usuario', bloqueada: true, usuarioId: cuenta.usuarioId });
    await new Layout(page).linkMenu('Automóviles').click();
    await expect(page).toHaveURL(/\/login\?volver=%2Fautomoviles$/);
    expect(await sesionGuardada(page)).toBeNull();
    await page.context().close();
  });

  test('si un administrador restablece la contraseña, la sesión se cierra en el próximo pedido', async ({
    browser,
    crearCuenta,
    apiAdmin,
  }) => {
    const { sesion, cuenta } = await crearCuenta();
    const page = await paginaConSesion(browser, sesion);
    await page.goto('/telefonos');
    await expect(page.getByRole('heading', { level: 2, name: 'Teléfonos' })).toBeVisible();

    await apiAdmin.restablecerPassword(cuenta.id, `${PASSWORD_E2E}-r`);
    await page.reload();
    await expect(page).toHaveURL(/\/login\?volver=%2Ftelefonos$/);
    await page.context().close();
  });
});
