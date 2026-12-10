import { expect, type Locator, type Page } from '@playwright/test';
import { textoNuevo, type Entidad } from '../entidades';
import { elegirOpcion } from './controles';

/** Listado generico /:slug. */
export class PaginaListado {
  readonly titulo: Locator;
  readonly botonNuevo: Locator;
  readonly busqueda: Locator;
  readonly filasPorPagina: Locator;
  readonly tabla: Locator;
  readonly filas: Locator;
  readonly total: Locator;
  readonly paginador: Locator;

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
    const plural = entidad.plural.toLowerCase();
    const singular = entidad.singular.toLowerCase();
    this.total = page.getByText(new RegExp(`^[\\d.]+ (${plural}|${singular})$`));
    this.paginador = page.getByRole('main').getByRole('navigation', { name: 'Paginación' });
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

  async totalRegistros(): Promise<number> {
    const texto = (await this.total.textContent()) ?? '';
    return Number(texto.split(' ')[0].replace(/\./g, ''));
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

  async irAPagina(n: number) {
    await this.paginador.getByRole('button', { name: String(n), exact: true }).click();
    await expect(this.paginaActiva()).toHaveText(String(n));
    await this.esperarCarga();
  }

  paginaActiva() {
    return this.paginador.locator('[aria-current="page"]');
  }
}
