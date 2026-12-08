import { expect, type Locator, type Page } from '@playwright/test';
import { elegirEnBuscador, elegirOpcion, escaparRegex, nombreExacto } from './controles';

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
      hasText: new RegExp('^' + escaparRegex(usuario) + String.raw`(\s*\(vos\))?$`),
    });
    return this.tabla.getByRole('row').filter({ has: celda });
  }

  async accion(usuario: string, accion: 'Editar' | 'Restablecer contraseña' | 'Eliminar') {
    await this.page.getByRole('button', { name: `Acciones de ${usuario}`, exact: true }).click();
    const item = this.page.getByRole('menuitem', { name: accion });
    return item;
  }

  modal(titulo: string | RegExp) {
    return new ModalCuenta(this.page, this.page.getByRole('dialog', { name: titulo }));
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
    await this.dialogo.getByText(modo, { exact: true }).click();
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
    return this.dialogo
      .locator('.mantine-InputWrapper-root')
      .filter({ has: this.page.getByText(nombreExacto(etiqueta)) })
      .locator('.mantine-InputWrapper-error');
  }
}
