import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Helpers para los controles de Angular Material que no se manejan con un simple `fill`/`click`.
 * Todos ubican los elementos por rol y nombre accesible, como lo haria una persona con un lector de pantalla.
 */

export const escaparRegex = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Nombre exacto, tolerando el asterisco de obligatorio que algunos controles suman al texto. */
export const nombreExacto = (texto: string) => new RegExp(`^${escaparRegex(texto)}(\\s*\\*)?$`);

/** Select no buscable (mat-select: enums, filas por pagina, rol): abre el desplegable y elige la opcion. */
export async function elegirOpcion(page: Page, combobox: Locator, opcion: string) {
  // Con el teclado: en el paginador, Material pone su area tactil encima del select.
  await combobox.press('Enter');
  await page.getByRole('option', { name: opcion, exact: true }).click();
  await expect(combobox).toHaveText(opcion);
}

/**
 * Select con busqueda remota (EntitySelect): escribe la busqueda, espera a que la API traiga la opcion y la elige.
 * `busqueda` por defecto es el texto de la opcion. Espera una unica opcion con ese texto: asi no elige una de la
 * lista anterior a la busqueda (que se aplica con debounce), ni una de dos registros que se muestran igual.
 */
export async function elegirEnBuscador(page: Page, combobox: Locator, opcion: string, busqueda = opcion) {
  // Foco en vez de click: con el campo vacio, la etiqueta flotante de Material cubre el centro del campo.
  await combobox.focus();
  await combobox.fill(busqueda);
  const candidata = page.getByRole('option', { name: opcion, exact: true });
  await expect(candidata).toHaveCount(1);
  await candidata.click();
  await expect(combobox).toHaveValue(opcion);
}

export interface FechaHora {
  anio: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
}

const dosDigitos = (n: number) => String(n).padStart(2, '0');

const campoFechaHora = (page: Page, etiqueta: string) => page.getByLabel(nombreExacto(etiqueta));

/** Campo de fecha y hora del navegador (`datetime-local`): su valor es siempre `aaaa-mm-ddTHH:mm`, en hora local. */
export async function elegirFechaHora(page: Page, etiqueta: string, f: FechaHora) {
  const campo = campoFechaHora(page, etiqueta);
  const valor = `${f.anio}-${dosDigitos(f.mes)}-${dosDigitos(f.dia)}T${dosDigitos(f.hora)}:${dosDigitos(f.minuto)}`;
  await campo.fill(valor);
  await expect(campo).toHaveValue(valor);
}

/** Fecha y hora cargadas en el campo, como "aaaa-mm-ddTHH:mm". */
export const valorFechaHora = (page: Page, etiqueta: string) => campoFechaHora(page, etiqueta).inputValue();

/** Tarjeta (mat-card): datos del detalle, colecciones, tarjetas del inicio. */
export const TARJETA = 'mat-card';

/** Notificacion (exito o error) con un texto: el snackbar de Material. */
export const notificacion = (page: Page, texto: string | RegExp) =>
  page.locator('mat-snack-bar-container').filter({ hasText: texto });

/**
 * Espera a que el dialogo termine de abrirse. Material lleva el foco a su primer control 150 ms despues: lo que se
 * escriba antes en otro campo puede terminar en ese.
 */
export async function dialogoListo(dialogo: Locator) {
  await expect(dialogo.locator(':focus')).toBeVisible();
}

/** Paginador de Material: su rango dice que se ve y el total ("26 – 50 de 312"). */
export class Paginador {
  readonly rango: Locator;

  constructor(readonly paginador: Locator) {
    this.rango = paginador.getByRole('status');
  }

  boton(nombre: 'Primera página' | 'Página anterior' | 'Página siguiente' | 'Última página') {
    return this.paginador.getByRole('button', { name: nombre, exact: true });
  }

  async total(): Promise<number> {
    const texto = (await this.rango.innerText()).trim();
    return Number(texto.split(' de ')[1].replace(/\./g, ''));
  }

  async esperarTotal(total: number) {
    await expect(this.rango).toHaveText(new RegExp(` de ${total.toLocaleString('es-AR').replace(/\./g, '\\.')}\\s*$`));
  }

  /** Verifica la pagina actual (desde 1) por el primer registro del rango. */
  async esperarPagina(pagina: number, filas = 25) {
    const desde = ((pagina - 1) * filas + 1).toLocaleString('es-AR').replace(/\./g, '\\.');
    await expect(this.rango).toHaveText(new RegExp(`^\\s*${desde} – `));
  }
}

/** Mensaje de validacion de un campo de formulario (mat-error de su mat-form-field). */
export function errorDeCampo(contenedor: Locator, etiqueta: string) {
  return contenedor
    .locator('mat-form-field')
    .filter({ has: contenedor.page().getByLabel(nombreExacto(etiqueta)) })
    .locator('mat-error');
}

/** Esquema de color efectivo: el elegido (`color-scheme` de <html>) o el del sistema si no se eligio. */
export function esquemaDe(page: Page): Promise<'light' | 'dark'> {
  return page.evaluate(() => {
    const elegido = document.documentElement.style.colorScheme;
    if (elegido === 'light' || elegido === 'dark') return elegido;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
}

/** Espera a estar en el detalle `/<slug>/<id>` y devuelve el Id numerico. */
export async function idDelDetalle(page: Page, slug: string): Promise<number> {
  await expect(page).toHaveURL(new RegExp(`/${slug}/\\d+$`));
  return Number(new URL(page.url()).pathname.split('/').pop());
}

/** Activa un interruptor (role switch): un click y se espera el estado, que Angular aplica un instante despues. */
export async function activar(interruptor: Locator) {
  if (!(await interruptor.isChecked())) await interruptor.click();
  await expect(interruptor).toBeChecked();
}
