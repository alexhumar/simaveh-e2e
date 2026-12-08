import { expect, type Locator, type Page } from '@playwright/test';
import type { Entidad } from '../entidades';
import { elegirEnBuscador, elegirFechaHora, elegirOpcion, nombreExacto, type FechaHora } from './controles';

/** Formulario generico de alta (/:slug/nueva) y edicion (/:slug/:id/editar). */
export class PaginaFormulario {
  readonly titulo: Locator;
  readonly formulario: Locator;
  readonly guardar: Locator;
  readonly cancelar: Locator;
  readonly errorGuardar: Locator;

  constructor(
    readonly page: Page,
    readonly entidad: Entidad,
  ) {
    const main = page.getByRole('main');
    this.titulo = main.getByRole('heading', { level: 2 });
    this.formulario = main.locator('form');
    this.guardar = this.formulario.getByRole('button', { name: 'Guardar' });
    this.cancelar = this.formulario.getByRole('link', { name: 'Cancelar' });
    this.errorGuardar = this.formulario.getByRole('alert').filter({ hasText: 'No se pudo guardar' });
  }

  async irAlta() {
    await this.page.goto(`/${this.entidad.slug}/nueva`);
    await expect(this.guardar).toBeVisible();
  }

  async irEdicion(clave: string | number) {
    await this.page.goto(`/${this.entidad.slug}/${encodeURIComponent(String(clave))}/editar`);
    await expect(this.guardar).toBeVisible();
  }

  texto(etiqueta: string) {
    return this.formulario.getByRole('textbox', { name: nombreExacto(etiqueta) });
  }

  interruptor(etiqueta: string) {
    return this.formulario.getByRole('switch', { name: nombreExacto(etiqueta) });
  }

  combobox(etiqueta: string) {
    return this.formulario.getByRole('combobox', { name: nombreExacto(etiqueta) });
  }

  /** Mensaje de error de validacion debajo de un campo. */
  errorDe(etiqueta: string) {
    return this.formulario
      .locator('.mantine-InputWrapper-root')
      .filter({ has: this.page.getByText(nombreExacto(etiqueta)) })
      .locator('.mantine-InputWrapper-error');
  }

  async completarTexto(etiqueta: string, valor: string) {
    await this.texto(etiqueta).fill(valor);
  }

  async elegirEnum(etiqueta: string, valor: string) {
    await elegirOpcion(this.page, this.combobox(etiqueta), valor);
  }

  async elegirFechaHora(etiqueta: string, valor: FechaHora) {
    await elegirFechaHora(this.page, etiqueta, valor);
  }

  /** Relacion simple a un unico set (EntitySelect con label). */
  async elegirRelacion(etiqueta: string, opcion: string, busqueda?: string) {
    await elegirEnBuscador(this.page, this.combobox(etiqueta), opcion, busqueda);
  }

  /** Bloque de una relacion a un tipo abstracto: etiqueta, selector del tipo (radio) y buscador. */
  relacionAbstracta(etiqueta: string) {
    return this.formulario
      .locator('div')
      .filter({ has: this.page.getByRole('paragraph').filter({ hasText: nombreExacto(etiqueta) }) })
      .filter({ has: this.page.getByRole('radiogroup') })
      .last();
  }

  /** Relacion a un tipo abstracto: primero el tipo concreto, despues la entidad. */
  async elegirRelacionAbstracta(etiqueta: string, tipo: string, opcion: string, busqueda?: string) {
    const bloque = this.relacionAbstracta(etiqueta);
    await bloque.getByText(tipo, { exact: true }).click();
    await expect(bloque.getByRole('radio', { name: tipo, exact: true })).toBeChecked();
    await elegirEnBuscador(this.page, bloque.getByRole('combobox'), opcion, busqueda);
  }
}
