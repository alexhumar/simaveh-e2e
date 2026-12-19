import { expect, type Locator, type Page } from '@playwright/test';
import { dialogoListo, elegirEnBuscador, elegirOpcion, errorDeCampo, escaparRegex, nombreExacto } from './controles';

/** Pantalla /administracion/cuentas. */
export class PaginaCuentas {
  readonly titulo: Locator;
  readonly nuevaCuenta: Locator;
  readonly tabla: Locator;

  constructor(readonly page: Page) {
    this.titulo = page.getByRole('heading', { level: 2, name: 'Cuentas', exact: true });
    this.nuevaCuenta = page.getByRole('button', { name: 'Nueva cuenta' });
    this.tabla = page.getByRole('main').getByRole('table');
  }

  async ir() {
    await this.page.goto('/administracion/cuentas');
    await expect(this.tabla).toBeVisible();
  }

  /** Fila de una cuenta, por nombre de usuario exacto (primera celda). */
  fila(usuario: string) {
    const celda = this.page.locator('td:first-child', {
      hasText: new RegExp(String.raw`^\s*` + escaparRegex(usuario) + String.raw`(\s*\(vos\))?\s*$`),
    });
    return this.tabla.getByRole('row').filter({ has: celda });
  }

  async accion(usuario: string, accion: 'Editar' | 'Restablecer contraseña' | 'Eliminar') {
    await this.page.getByRole('button', { name: `Acciones de ${usuario}`, exact: true }).click();
    const item = this.page.getByRole('menuitem', { name: accion });
    return item;
  }

  async modal(titulo: string | RegExp) {
    const dialogo = this.page.getByRole('dialog', { name: titulo });
    await dialogoListo(dialogo);
    return new ModalCuenta(this.page, dialogo);
  }
}

/** Modal de alta / edicion / restablecer / eliminar cuenta. */
export class ModalCuenta {
  readonly guardar: Locator;
  readonly error: Locator;

  constructor(
    readonly page: Page,
    readonly dialogo: Locator,
  ) {
    this.guardar = dialogo.getByRole('button', { name: /^(Guardar|Restablecer|Eliminar)$/ });
    this.error = dialogo.getByRole('alert');
  }

  campo(etiqueta: string) {
    return this.dialogo.getByLabel(nombreExacto(etiqueta));
  }

  async elegirRol(rol: 'Administrador' | 'Usuario') {
    await elegirOpcion(this.page, this.dialogo.getByRole('combobox', { name: 'Rol' }), rol);
  }

  async modoPersona(modo: 'Persona existente' | 'Crear persona nueva') {
    const opcion = this.dialogo.getByRole('radio', { name: modo, exact: true });
    await opcion.click();
    await expect(opcion).toBeChecked();
  }

  async elegirPersona(texto: string, busqueda?: string) {
    await elegirEnBuscador(
      this.page,
      this.dialogo.getByRole('combobox', { name: 'Persona vinculada (Usuario)' }),
      texto,
      busqueda,
    );
  }

  errorDe(etiqueta: string) {
    return errorDeCampo(this.dialogo, etiqueta);
  }
}
