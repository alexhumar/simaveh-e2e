import { expect, test } from '../../src/fixtures';
import { PASSWORD_E2E } from '../../src/entorno';
import { Layout } from '../../src/paginas/layout';
import { dialogoListo, notificacion } from '../../src/paginas/controles';
import { PaginaLogin } from '../../src/paginas/login';
import { OPCIONES_CONTEXTO, paginaConSesion, sesionGuardada } from '../../src/sesion';

// specs/03-sesion.md - Cierre de sesion, varias pestañas y cambio de contraseña.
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
