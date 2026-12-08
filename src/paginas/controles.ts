import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Helpers para los controles de Mantine que no se manejan con un simple `fill`/`click`.
 * Todos ubican los elementos por rol y nombre accesible, como lo haria una persona con un lector de pantalla.
 */

export const escaparRegex = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Nombre exacto, tolerando el asterisco de obligatorio que algunos controles suman al texto. */
export const nombreExacto = (texto: string) => new RegExp(`^${escaparRegex(texto)}(\\s*\\*)?$`);

/** Select no buscable (enums, filas por pagina, rol): abre el desplegable y elige la opcion. */
export async function elegirOpcion(page: Page, combobox: Locator, opcion: string) {
  await combobox.click();
  await page.getByRole('option', { name: opcion, exact: true }).click();
  await expect(combobox).toHaveValue(opcion);
}

/**
 * Select con busqueda remota (EntitySelect): escribe la busqueda, espera a que la API traiga la opcion y la elige.
 * `busqueda` por defecto es el texto de la opcion. Espera una unica opcion con ese texto: asi no elige una de la
 * lista anterior a la busqueda (que se aplica con debounce), ni una de dos registros que se muestran igual.
 */
export async function elegirEnBuscador(page: Page, combobox: Locator, opcion: string, busqueda = opcion) {
  await combobox.click();
  await combobox.fill(busqueda);
  const candidata = page.getByRole('option', { name: opcion, exact: true });
  await expect(candidata).toHaveCount(1);
  await candidata.click();
  await expect(combobox).toHaveValue(opcion);
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export interface FechaHora {
  anio: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
}

/**
 * DateTimePicker de Mantine: el campo es un boton que abre un dialogo con el calendario, la hora (dos spinbutton)
 * y un boton para confirmar. Navega meses con las flechas del encabezado hasta llegar al mes pedido.
 */
export async function elegirFechaHora(page: Page, etiqueta: string, f: FechaHora) {
  await page.getByRole('button', { name: nombreExacto(etiqueta) }).click();
  const dialogo = page.getByRole('dialog', { name: nombreExacto(etiqueta) });
  await expect(dialogo).toBeVisible();

  const encabezado = dialogo.getByRole('button', { name: /^[a-zñ]+ \d{4}$/ });
  const objetivo = f.anio * 12 + (f.mes - 1);
  for (let i = 0; i < 240; i++) {
    const [mes, anio] = (await encabezado.textContent())!.trim().split(' ');
    const actual = Number(anio) * 12 + MESES.indexOf(mes);
    if (actual === objetivo) break;
    // Encabezado del calendario: [anterior] [mes año] [siguiente], los tres primeros botones del dialogo.
    await dialogo
      .getByRole('button')
      .nth(actual > objetivo ? 0 : 2)
      .click();
  }

  await dialogo.getByRole('button', { name: `${f.dia} ${MESES[f.mes - 1]} ${f.anio}`, exact: true }).click();
  const campos = dialogo.getByRole('spinbutton');
  const p = (n: number) => String(n).padStart(2, '0');
  await campos.nth(0).pressSequentially(p(f.hora), { delay: 60 });
  await campos.nth(1).pressSequentially(p(f.minuto), { delay: 60 });
  // El ultimo boton del dialogo confirma la fecha y la hora.
  await dialogo.getByRole('button').last().click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole('button', { name: nombreExacto(etiqueta) })).toHaveText(
    `${p(f.dia)}/${p(f.mes)}/${f.anio} ${p(f.hora)}:${p(f.minuto)}`,
  );
}

/** Notificacion de Mantine con un texto (exito o error). */
export const notificacion = (page: Page, texto: string | RegExp) =>
  page.locator('.mantine-Notification-root').filter({ hasText: texto });

/** Espera a estar en el detalle `/<slug>/<id>` y devuelve el Id numerico. */
export async function idDelDetalle(page: Page, slug: string): Promise<number> {
  await expect(page).toHaveURL(new RegExp(`/${slug}/\\d+$`));
  return Number(new URL(page.url()).pathname.split('/').pop());
}
