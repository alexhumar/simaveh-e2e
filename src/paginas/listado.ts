import { expect, type Locator, type Page } from '@playwright/test';
import { textoNuevo, type Entidad } from '../entidades';
import { Paginador, elegirOpcion } from './controles';

/** Listado generico /:slug. */
export class PaginaListado {
  readonly titulo: Locator;
  readonly botonNuevo: Locator;
  readonly busqueda: Locator;
  readonly filasPorPagina: Locator;
  readonly tabla: Locator;
  readonly filas: Locator;
  readonly paginador: Paginador;

  constructor(
    readonly page: Page,
    readonly entidad: Entidad,
  ) {
    this.titulo = page.getByRole('heading', { level: 2, name: entidad.plural, exact: true });
    this.botonNuevo = page
      .getByRole('main')
      .getByRole('link', { name: textoNuevo(entidad), exact: true })
      .first();
    this.busqueda = page.getByLabel(`Buscar ${entidad.plural.toLowerCase()}`, { exact: true });
    this.filasPorPagina = page.getByRole('combobox', { name: 'Filas por página' });
    this.tabla = page.getByRole('main').getByRole('table');
    // Filas de datos: las que tienen el link al detalle en la primera columna.
    this.filas = this.tabla.getByRole('row').filter({ has: page.getByRole('cell').first().getByRole('link') });
    this.paginador = new Paginador(page.getByRole('main').getByRole('group', { name: 'Paginación' }));
  }

  async ir(query = '') {
    await this.page.goto(`/${this.entidad.slug}${query}`);
    await this.esperarCarga();
  }

  /** Espera a que la tabla este cargada (no el loader) y sin consulta en curso. */
  async esperarCarga() {
    await expect(this.titulo).toBeVisible();
    await expect(this.tabla).toBeVisible();
    await expect(this.tabla).toHaveCSS('opacity', '1');
  }

  totalRegistros(): Promise<number> {
    return this.paginador.total();
  }

  async buscar(texto: string) {
    await this.busqueda.fill(texto);
    // La busqueda se aplica con debounce de 300 ms; despues se espera a que termine la consulta.
    await this.page.waitForTimeout(450);
    await this.esperarCarga();
  }

  async cambiarFilasPorPagina(n: number) {
    await elegirOpcion(this.page, this.filasPorPagina, String(n));
    await this.esperarCarga();
  }

  encabezado(nombre: string) {
    return this.tabla.getByRole('columnheader', { name: nombre, exact: true });
  }

  /** Alterna el orden de una columna y espera los datos nuevos (el primer click ordena ascendente). */
  async ordenarPor(nombre: string) {
    const encabezado = this.encabezado(nombre);
    const esperado = (await encabezado.getAttribute('aria-sort')) === 'ascending' ? 'descending' : 'ascending';
    await encabezado.getByRole('button').click();
    await expect(encabezado).toHaveAttribute('aria-sort', esperado);
    await this.esperarCarga();
  }

  /** Textos de una columna (por indice) en la pagina actual. */
  async columna(indice: number): Promise<string[]> {
    return (await this.filas.locator(`td:nth-child(${indice + 1})`).allTextContents()).map((t) => t.trim());
  }

  fila(texto: string | RegExp) {
    return this.filas.filter({ hasText: texto });
  }

  /** Pasa a la pagina siguiente y espera sus datos. */
  async irAPaginaSiguiente() {
    const rango = (await this.paginador.rango.innerText()).trim();
    await this.paginador.boton('Página siguiente').click();
    await expect(this.paginador.rango).not.toHaveText(rango);
    await this.esperarCarga();
  }
}
