import type { Locator, Page } from '@playwright/test';
import { TARJETA } from './controles';

/** Pantalla de inicio (/). */
export class PaginaInicio {
  readonly titulo: Locator;
  readonly saludo: Locator;
  readonly proximos: Locator;

  constructor(readonly page: Page) {
    this.titulo = page.getByRole('heading', { level: 2, name: 'Inicio' });
    this.saludo = page.getByRole('main').getByText(/^Hola, .+\.$/);
    this.proximos = page
      .getByRole('main')
      .locator(TARJETA)
      .filter({ has: page.getByRole('heading', { level: 4, name: 'Próximos mantenimientos' }) });
  }

  async ir() {
    await this.page.goto('/');
  }

  /** Tarjeta de total de una entidad destacada: es un link a su listado. */
  tarjetaTotal(plural: string) {
    return this.page
      .getByRole('main')
      .getByRole('link')
      .filter({ has: this.page.getByText(plural, { exact: true }) });
  }

  filaAviso(patenteFormateada: string) {
    return this.proximos.getByRole('row').filter({
      has: this.page.getByRole('link', { name: `Automóvil ${patenteFormateada}` }),
    });
  }
}
