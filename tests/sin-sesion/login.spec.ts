import { expect, test } from '../../src/fixtures';
import { CUENTA_ADMIN } from '../../src/entorno';
import { esquemaDe } from '../../src/paginas/controles';
import { PaginaInicio } from '../../src/paginas/inicio';
import { PaginaLogin } from '../../src/paginas/login';
import { sesionGuardada } from '../../src/sesion';

// specs/03-sesion.md - Inicio de sesion.
test.describe('Inicio de sesión', () => {
  test('sin sesión, cualquier ruta redirige al login con ?volver=', async ({ page }) => {
    await page.goto('/marcas?q=fiat');
    await expect(page).toHaveURL(/\/login\?volver=%2Fmarcas%3Fq%3Dfiat$/);
    await expect(new PaginaLogin(page).ingresar).toBeVisible();
  });

  test('valida que se ingresen usuario y contraseña', async ({ page }) => {
    const login = new PaginaLogin(page);
    await login.ir();
    await login.ingresar.click();
    await expect(page.getByText('Ingresá el usuario.')).toBeVisible();
    await expect(page.getByText('Ingresá la contraseña.')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('credenciales incorrectas muestran el error de la API', async ({ page }) => {
    const login = new PaginaLogin(page);
    await login.ir();
    // Cuenta inexistente: no suma intentos fallidos a ninguna cuenta real.
    await login.iniciarSesion('no-existe-e2e', 'cualquiera1');
    await expect(login.error).toContainText('Usuario o contraseña incorrectos.');
    expect(await sesionGuardada(page)).toBeNull();
  });

  test('con credenciales válidas entra al inicio y guarda la sesión', async ({ page }) => {
    const login = new PaginaLogin(page);
    await login.ir();
    await login.iniciarSesion(CUENTA_ADMIN.usuario, CUENTA_ADMIN.password);
    await expect(page).toHaveURL(/\/$/);
    const inicio = new PaginaInicio(page);
    await expect(inicio.saludo).toHaveText(`Hola, ${CUENTA_ADMIN.usuario}.`);
    expect(await sesionGuardada(page)).toMatchObject({
      token: expect.any(String),
      expiraEn: expect.any(String),
      tokenRefresco: expect.any(String),
      tokenRefrescoExpiraEn: expect.any(String),
      cuentaId: expect.any(Number),
    });

    // La sesion sobrevive a recargar la pagina.
    await page.reload();
    await expect(inicio.saludo).toHaveText(`Hola, ${CUENTA_ADMIN.usuario}.`);
  });

  test('después de ingresar vuelve a la ruta de ?volver=', async ({ page }) => {
    await page.goto('/provincias?orden=-Nombre');
    await expect(page).toHaveURL(/\/login\?volver=/);
    await new PaginaLogin(page).iniciarSesion(CUENTA_ADMIN.usuario, CUENTA_ADMIN.password);
    await expect(page).toHaveURL(/\/provincias\?orden=-Nombre$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Provincias' })).toBeVisible();
  });

  test('?volver= ignora destinos externos', async ({ page }) => {
    const login = new PaginaLogin(page);
    await page.goto('/login?volver=//ejemplo.com/robar');
    await login.iniciarSesion(CUENTA_ADMIN.usuario, CUENTA_ADMIN.password);
    await expect(page).toHaveURL(/localhost:\d+\/$/);
  });

  test('con sesión abierta, /login redirige directo al destino', async ({ page }) => {
    const login = new PaginaLogin(page);
    await login.ir();
    await login.iniciarSesion(CUENTA_ADMIN.usuario, CUENTA_ADMIN.password);
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/login?volver=/marcas');
    await expect(page).toHaveURL(/\/marcas$/);
  });

  test('una sesión con el token de refresco vencido se descarta sin consultar a la API', async ({ page }) => {
    await page.goto('/login');
    await page.evaluate(() =>
      localStorage.setItem(
        'simaveh.sesion',
        JSON.stringify({
          token: 'vencido',
          expiraEn: '2000-01-01T00:00:00Z',
          tokenRefresco: 'vencido',
          tokenRefrescoExpiraEn: '2000-01-01T00:00:00Z',
          cuentaId: 1,
        }),
      ),
    );
    let consultoMe = false;
    page.on('request', (r) => {
      if (r.url().includes('/auth/me')) consultoMe = true;
    });
    await page.goto('/marcas');
    await expect(page).toHaveURL(/\/login\?volver=%2Fmarcas$/);
    expect(consultoMe).toBe(false);
    expect(await sesionGuardada(page)).toBeNull();
  });

  test('el login también alterna el tema claro / oscuro', async ({ page }) => {
    await page.goto('/login');
    const boton = page.getByRole('button', { name: /^Cambiar a modo (claro|oscuro)$/ });
    const antes = await esquemaDe(page);
    await boton.click();
    await expect.poll(() => esquemaDe(page)).toBe(antes === 'dark' ? 'light' : 'dark');
  });
});
