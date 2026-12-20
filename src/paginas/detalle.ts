import { expect, type Locator, type Page } from '@playwright/test';
import type { Entidad } from '../entidades';
import { Paginador, TARJETA, elegirEnBuscador } from './controles';

/** Detalle generico /:slug/:id. */
export class PaginaDetalle {
  readonly titulo: Locator;
  readonly volver: Locator;
  readonly editar: Locator;
  readonly eliminar: Locator;
  readonly datos: Locator;
  readonly error: Locator;

  constructor(
    readonly page: Page,
    readonly entidad: Entidad,
  ) {
    const main = page.getByRole('main');
    this.titulo = main.getByRole('heading', { level: 2 });
    this.volver = main.getByRole('link', { name: 'Volver', exact: true });
    this.editar = main.getByRole('link', { name: 'Editar', exact: true });
    this.eliminar = main.getByRole('button', { name: 'Eliminar', exact: true });
    // Primera tarjeta: propiedades simples y relaciones simples.
    this.datos = main.locator(TARJETA).first();
    this.error = main.getByRole('alert').filter({ hasText: `No se pudo cargar ${entidad.singular.toLowerCase()}` });
  }

  async ir(clave: string | number) {
    await this.page.goto(`/${this.entidad.slug}/${encodeURIComponent(String(clave))}`);
  }

  async esperarCarga() {
    await expect(this.titulo).toBeVisible();
    await expect(this.datos).toBeVisible();
  }

  /** Valor de una etiqueta en el bloque de datos (`dt` / `dd`): el link, si es una relacion, o el texto. */
  valor(etiqueta: string) {
    return this.datos.locator(
      `xpath=.//dt[normalize-space(.)="${etiqueta}"]/following-sibling::dd[1]/descendant-or-self::*[not(*)]`,
    );
  }

  /** Tarjeta de una coleccion (ej. "Categorías"). */
  coleccion(nombre: string) {
    return new TarjetaColeccion(this.page, nombre);
  }

  async eliminarConfirmando() {
    await this.eliminar.click();
    const dialogo = this.page.getByRole('dialog', { name: `Eliminar ${this.entidad.singular.toLowerCase()}` });
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('button', { name: 'Eliminar', exact: true }).click();
    return dialogo;
  }
}

/** Tarjeta de una relacion de coleccion en el detalle. */
export class TarjetaColeccion {
  readonly tarjeta: Locator;
  readonly paginador: Paginador;
  readonly buscador: Locator;
  readonly agregar: Locator;
  readonly elementos: Locator;
  readonly vacia: Locator;

  constructor(
    readonly page: Page,
    readonly nombre: string,
  ) {
    this.tarjeta = page
      .getByRole('main')
      .locator(TARJETA)
      .filter({ has: page.getByRole('heading', { level: 3, name: nombre, exact: true }) });
    this.paginador = new Paginador(this.tarjeta.getByRole('group', { name: `Páginas de ${nombre}`, exact: true }));
    this.buscador = this.tarjeta.getByRole('combobox');
    this.agregar = this.tarjeta.getByRole('button', { name: 'Agregar' });
    this.elementos = this.tarjeta.getByRole('listitem');
    this.vacia = this.tarjeta.getByText('Sin elementos.');
  }

  elemento(texto: string) {
    return this.tarjeta.getByRole('link', { name: texto, exact: true });
  }

  async agregarElemento(texto: string, busqueda = texto) {
    await elegirEnBuscador(this.page, this.buscador, texto, busqueda);
    await this.agregar.click();
    await expect(this.elemento(texto)).toBeVisible();
  }

  async quitar(texto: string) {
    await this.tarjeta.getByRole('button', { name: `Quitar ${texto}`, exact: true }).click();
    await expect(this.elemento(texto)).toBeHidden();
  }
}
