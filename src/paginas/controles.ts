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
  await combobox.click();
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

/** Bloque de un campo de fecha y hora: el campo de la fecha (con la etiqueta) y el de la hora ("Hora"). */
function campoFechaHora(page: Page, etiqueta: string) {
  const fecha = page.getByRole('textbox', { name: nombreExacto(etiqueta) });
  const bloque = page.locator('app-datetime-input').filter({ has: fecha });
  return { fecha, hora: bloque.getByRole('combobox', { name: nombreExacto('Hora') }) };
}

/**
 * Campo de fecha y hora (datepicker y timepicker de Material): se escriben la fecha (dd/mm/aaaa) y la hora (HH:mm),
 * como lo haria alguien con el teclado, y se verifica lo que muestran.
 */
export async function elegirFechaHora(page: Page, etiqueta: string, f: FechaHora) {
  const { fecha, hora } = campoFechaHora(page, etiqueta);
  const textoFecha = `${dosDigitos(f.dia)}/${dosDigitos(f.mes)}/${f.anio}`;
  const textoHora = `${dosDigitos(f.hora)}:${dosDigitos(f.minuto)}`;
  await fecha.fill(textoFecha);
  await fecha.blur();
  await hora.fill(textoHora);
  await hora.blur();
  await expect(fecha).toHaveValue(textoFecha);
  await expect(hora).toHaveValue(textoHora);
}

/** Fecha y hora que muestra el campo, como "dd/mm/aaaa HH:mm". */
export async function valorFechaHora(page: Page, etiqueta: string): Promise<string> {
  const { fecha, hora } = campoFechaHora(page, etiqueta);
  return `${await fecha.inputValue()} ${await hora.inputValue()}`.trim();
}

/** Tarjeta (mat-card): datos del detalle, colecciones, tarjetas del inicio. */
export const TARJETA = 'mat-card';

/** Notificacion (exito o error) con un texto: el contenido del snackbar, con role="status". */
export const notificacion = (page: Page, texto: string | RegExp) => page.getByRole('status').filter({ hasText: texto });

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
