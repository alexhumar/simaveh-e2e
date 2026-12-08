import { expect, type Locator, type Page } from '@playwright/test';
import { escaparRegex } from './controles';

/** Header, menu lateral y avisos comunes a todas las pantallas con sesion. */
export class Layout {
  readonly titulo: Locator;
  readonly versiones: Locator;
  readonly botonCuenta: Locator;
  readonly menu: Locator;
  readonly avisoCambiarPassword: Locator;
  readonly avisoSinPersona: Locator;

  constructor(readonly page: Page) {
    this.titulo = page.getByRole('banner').getByRole('link').filter({ hasText: 'SiMaVeh' });
    this.versiones = page.getByRole('banner').getByText(/^UI v\d+\.\d+\.\d+/);
    this.botonCuenta = page.getByRole('button', { name: 'Cuenta' });
    this.menu = page.getByRole('navigation').filter({ has: page.getByRole('link', { name: 'Inicio' }) });
    this.avisoCambiarPassword = page.getByRole('alert').filter({ hasText: 'Cambiá tu contraseña' });
    this.avisoSinPersona = page.getByRole('alert').filter({ hasText: 'Cuenta sin persona vinculada' });
  }

  /** Boton de tema: su nombre dice a que modo cambia. */
  botonTema() {
    return this.page.getByRole('button', { name: /^Cambiar a modo (claro|oscuro)$/ });
  }

  /** Esquema de color aplicado por Mantine en <html data-mantine-color-scheme>. */
  async esquema(): Promise<string | null> {
    return this.page.locator('html').getAttribute('data-mantine-color-scheme');
  }

  linkMenu(nombre: string) {
    return this.menu.getByRole('link', { name: nombre, exact: true });
  }

  /** Grupo desplegable del menu del Administrador (Vehículos, Geografía, Administración, ...). */
  grupoMenu(nombre: string) {
    // Los grupos son NavLink sin href (un grupo puede llamarse igual que una entidad: "Reparadores").
    return this.menu
      .locator('.mantine-NavLink-root:not([href])')
      .filter({ hasText: new RegExp('^' + escaparRegex(nombre) + '$') });
  }

  /** Abre el grupo (si esta cerrado) y navega al link. */
  async irPorMenu(grupo: string | null, nombre: string) {
    const link = this.linkMenu(nombre);
    if (grupo && !(await link.isVisible())) await this.grupoMenu(grupo).click();
    await link.click();
  }

  async abrirMenuCuenta() {
    await this.botonCuenta.click();
    const menu = this.page.getByRole('menu');
    await expect(menu).toBeVisible();
    return menu;
  }

  async cerrarSesion() {
    const menu = await this.abrirMenuCuenta();
    await menu.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
  }

  async abrirCambioPassword() {
    const menu = await this.abrirMenuCuenta();
    await menu.getByRole('menuitem', { name: 'Cambiar contraseña' }).click();
    return new ModalCambioPassword(this.page);
  }
}

/** Modal "Cambiar contraseña" (propia). */
export class ModalCambioPassword {
  readonly dialogo: Locator;

  constructor(readonly page: Page) {
    this.dialogo = page.getByRole('dialog', { name: 'Cambiar contraseña' });
  }

  async completar(actual: string, nueva: string, repetir = nueva) {
    await this.dialogo.getByLabel('Contraseña actual').fill(actual);
    await this.dialogo.getByLabel('Contraseña nueva', { exact: true }).fill(nueva);
    await this.dialogo.getByLabel('Repetir contraseña nueva').fill(repetir);
    await this.dialogo.getByRole('button', { name: 'Guardar' }).click();
  }
}
