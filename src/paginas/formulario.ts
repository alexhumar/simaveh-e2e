import { expect, type Locator, type Page } from '@playwright/test';
import type { Entidad } from '../entidades';
import {
  elegirEnBuscador,
  elegirFechaHora,
  elegirOpcion,
  errorDeCampo,
  nombreExacto,
  valorFechaHora,
  type FechaHora,
} from './controles';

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

  /**
   * Registra desde ahora los pedidos de escritura (POST/PUT/PATCH/DELETE) a la API: sirve para comprobar que un
   * error de validacion de la interfaz no envio nada.
   */
  registrarEscrituras(): string[] {
    const escrituras: string[] = [];
    this.page.on('request', (r) => {
      if (r.method() !== 'GET' && r.url().includes('/simaveh/')) escrituras.push(`${r.method()} ${r.url()}`);
    });
    return escrituras;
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
    return errorDeCampo(this.formulario, etiqueta);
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

  /** Fecha y hora mostradas en un campo de fecha, como "aaaa-mm-ddTHH:mm". */
  valorFechaHora(etiqueta: string) {
    return valorFechaHora(this.page, etiqueta);
  }

  /** Relacion simple a un unico set (EntitySelect con label). */
  async elegirRelacion(etiqueta: string, opcion: string, busqueda?: string) {
    await elegirEnBuscador(this.page, this.combobox(etiqueta), opcion, busqueda);
  }

  /** Selector del tipo concreto de una relacion a un tipo abstracto (radiogroup "Tipo de <etiqueta>"). */
  tipoDeRelacion(etiqueta: string) {
    return this.formulario.getByRole('radiogroup', { name: `Tipo de ${etiqueta}`, exact: true });
  }

  /** Relacion a un tipo abstracto: primero el tipo concreto, despues la entidad. */
  async elegirRelacionAbstracta(etiqueta: string, tipo: string, opcion: string, busqueda?: string) {
    const radio = this.tipoDeRelacion(etiqueta).getByRole('radio', { name: tipo, exact: true });
    await radio.click();
    await expect(radio).toBeChecked();
    await elegirEnBuscador(this.page, this.combobox(etiqueta), opcion, busqueda);
  }
}
