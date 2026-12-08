import { expect, test } from '../../src/fixtures';
import { CUENTA_ADMIN } from '../../src/entorno';
import { ENTIDADES, GRUPOS_MENU } from '../../src/entidades';
import { Layout } from '../../src/paginas/layout';

// specs/02-navegacion-y-layout.md - Header, menu lateral del Administrador, tema y avisos.
test.describe('Layout del Administrador', () => {
  test('el header muestra el título, las versiones y el menú de la cuenta', async ({ page, apiAdmin }) => {
    await page.goto('/marcas');
    const layout = new Layout(page);
    const version = await apiAdmin.version();
    await expect(layout.versiones).toHaveText(
      new RegExp(`^UI v\\d+\\.\\d+\\.\\d+ · API v${version.replace(/\./g, '\\.')}$`),
    );

    const menu = await layout.abrirMenuCuenta();
    await expect(menu.getByText(`${CUENTA_ADMIN.usuario} · Administrador`)).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Cambiar contraseña' })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Cerrar sesión' })).toBeVisible();
    await page.keyboard.press('Escape');

    await layout.titulo.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Inicio' })).toBeVisible();
  });

  test('una cuenta con la contraseña ya cambiada no ve avisos', async ({ page }) => {
    await page.goto('/');
    const layout = new Layout(page);
    await expect(page.getByRole('heading', { level: 2, name: 'Inicio' })).toBeVisible();
    await expect(layout.avisoCambiarPassword).toBeHidden();
    await expect(layout.avisoSinPersona).toBeHidden();
  });

  test('el menú tiene los grupos en orden, Administración y un link por entidad', async ({ page }) => {
    await page.goto('/');
    const layout = new Layout(page);
    const textos = (await layout.menu.innerText()).split('\n').map((t) => t.trim());
    const indices = [...GRUPOS_MENU, 'Administración'].map((g) => textos.indexOf(g));
    expect(indices.every((i) => i >= 0)).toBe(true);
    expect([...indices].sort((a, b) => a - b)).toEqual(indices);

    // Cada grupo, al abrirlo, lista sus entidades en orden alfabetico.
    for (const grupo of GRUPOS_MENU) {
      await layout.grupoMenu(grupo).click();
      const esperadas = ENTIDADES.filter((e) => e.grupo === grupo)
        .map((e) => e.plural)
        .sort((a, b) => a.localeCompare(b, 'es'));
      for (const plural of esperadas) await expect(layout.linkMenu(plural)).toBeVisible();
    }
    await layout.grupoMenu('Administración').click();
    await expect(layout.linkMenu('Cuentas')).toHaveAttribute('href', '/administracion/cuentas');
  });

  test('cada link del menú abre el listado de su entidad', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/');
    const layout = new Layout(page);
    for (const e of ENTIDADES) {
      await layout.irPorMenu(e.grupo, e.plural);
      await expect(page).toHaveURL(new RegExp(`/${e.slug}$`));
      await expect(page.getByRole('heading', { level: 2, name: e.plural, exact: true })).toBeVisible();
      // El link de la seccion actual queda marcado como activo.
      await expect(layout.linkMenu(e.plural)).toHaveAttribute('data-active', 'true');
    }
    await layout.irPorMenu('Administración', 'Cuentas');
    await expect(page.getByRole('heading', { level: 2, name: 'Cuentas' })).toBeVisible();
    await layout.linkMenu('Inicio').click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('el grupo de la sección actual aparece abierto', async ({ page }) => {
    await page.goto('/localidades');
    const layout = new Layout(page);
    await expect(layout.linkMenu('Localidades')).toBeVisible();
    await expect(layout.linkMenu('Marcas')).toBeHidden();
  });

  test('el tema alterna entre claro y oscuro y se recuerda al recargar', async ({ page }) => {
    await page.goto('/');
    const layout = new Layout(page);
    const inicial = await layout.esquema();
    const otro = inicial === 'dark' ? 'light' : 'dark';
    await expect(layout.botonTema()).toHaveAccessibleName(
      inicial === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro',
    );
    await layout.botonTema().click();
    await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', otro);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', otro);
    await layout.botonTema().click();
    await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', inicial!);
  });

  test('en pantallas chicas el menú se abre con el botón y se cierra al elegir una opción', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    const layout = new Layout(page);
    const burger = page.getByRole('button', { name: 'Abrir menú' });
    await expect(burger).toBeVisible();
    await expect(layout.linkMenu('Inicio')).not.toBeInViewport();
    await burger.click();
    await expect(layout.linkMenu('Inicio')).toBeInViewport();
    await layout.irPorMenu('Geografía', 'Países');
    await expect(page.getByRole('heading', { level: 2, name: 'Países' })).toBeVisible();
    await expect(layout.linkMenu('Inicio')).not.toBeInViewport();
  });
});

test.describe('Página no encontrada', () => {
  for (const ruta of ['/no-existe', '/no-existe/1', '/marcas/1/editar/otra-cosa']) {
    test(`${ruta} muestra "Página no encontrada"`, async ({ page }) => {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 2, name: 'Página no encontrada' })).toBeVisible();
      await page.getByRole('link', { name: 'Volver al inicio' }).click();
      await expect(page).toHaveURL(/\/$/);
    });
  }
});
