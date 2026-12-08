/** Generadores de datos unicos por corrida, para que los tests no choquen entre si ni con los de otro worker. */

let contador = 0;
const sello = () =>
  `${Date.now().toString(36).slice(-5)}${(contador++).toString(36)}${Math.floor(Math.random() * 36).toString(36)}`;

/** Texto unico con prefijo reconocible: "E2E Marca k3x9a0q". */
export const unico = (prefijo: string) => `E2E ${prefijo} ${sello()}`;

/** Numero entero aleatorio en [min, max]. */
export const entero = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

const LETRAS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const letra = () => LETRAS[entero(0, LETRAS.length - 1)];

/** Patente Mercosur aleatoria: "AB123CD" (el front la muestra como "AB 123 CD"). */
export const patente = () => `${letra()}${letra()}${entero(100, 999)}${letra()}${letra()}`;

/** Fecha ISO 8601 con la zona horaria de Argentina, como la manda el front: 2026-11-27T19:00:00-03:00. */
export function isoArgentina(anio: number, mes: number, dia: number, hora = 10, minuto = 0): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${anio}-${p(mes)}-${p(dia)}T${p(hora)}:${p(minuto)}:00-03:00`;
}

/** Hoy en Argentina (la suite corre con timezone America/Argentina/Buenos_Aires). */
export function hoy(): { anio: number; mes: number; dia: number } {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(new Date())
    .split('-')
    .map(Number);
  return { anio: partes[0], mes: partes[1], dia: partes[2] };
}

/** Formato de fecha del listado y del detalle (es-AR, dateStyle short + timeStyle short): "10/12/26, 14:45". */
export function fechaCorta(anio: number, mes: number, dia: number, hora: number, minuto: number): string {
  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date(isoArgentina(anio, mes, dia, hora, minuto)));
}
