import { readFileSync } from 'node:fs';
import path from 'node:path';
import semver from 'semver';
import { DIR_API, DIR_UI, RAIZ } from './entorno';

/**
 * Compatibilidad de la suite con la API y el front (specs/versionado.md).
 * Cada version de los tests declara en su package.json los rangos semver de la API y la UI contra los que fue escrita;
 * la suite aborta si las versiones encontradas no entran en esos rangos, salvo con E2E_IGNORAR_VERSIONES=1.
 */

export interface ParVersiones {
  api: string;
  ui: string;
}

export interface Declaracion {
  /** Version de los tests e2e. */
  version: string;
  /** Rangos semver compatibles. */
  compatibilidad: ParVersiones;
}

export const IGNORAR_VERSIONES = !!process.env.E2E_IGNORAR_VERSIONES;

const leerJson = <T>(archivo: string): T => JSON.parse(readFileSync(archivo, 'utf8')) as T;

export function versionesDeclaradas(): Declaracion {
  const { version, compatibilidad } = leerJson<Partial<Declaracion>>(path.join(RAIZ, 'package.json'));
  if (!version || !compatibilidad?.api || !compatibilidad.ui) {
    throw new Error('package.json debe declarar "version" y "compatibilidad": { "api": "<rango>", "ui": "<rango>" }.');
  }
  return { version, compatibilidad };
}

/** Version de la UI: la de su package.json (el servidor de desarrollo de la suite sirve ese mismo codigo). */
export function versionUi(): string {
  return leerJson<{ version: string }>(path.join(DIR_UI, 'package.json')).version;
}

/** Version de la API segun el codigo fuente (Directory.Build.props), antes de compilarla. */
export function versionApiFuente(): string {
  const props = readFileSync(path.join(DIR_API, 'Directory.Build.props'), 'utf8');
  const version = /<Version>\s*([^<\s]+)\s*<\/Version>/.exec(props)?.[1];
  if (!version) throw new Error(`No se encontro <Version> en ${path.join(DIR_API, 'Directory.Build.props')}.`);
  return version;
}

/** Devuelve las incompatibilidades (vacio si el par es compatible). */
export function incompatibilidades(encontradas: ParVersiones, declaracion = versionesDeclaradas()): string[] {
  const nombres: Record<keyof ParVersiones, string> = { api: 'API (simaveh)', ui: 'UI (simaveh-ui)' };
  return (Object.keys(nombres) as (keyof ParVersiones)[])
    .filter((k) => !semver.satisfies(encontradas[k], declaracion.compatibilidad[k]))
    .map((k) => `${nombres[k]} ${encontradas[k]} no entra en el rango declarado ${declaracion.compatibilidad[k]}`);
}

/** Mensaje completo para el error o la advertencia. */
export function mensajeIncompatible(problemas: string[], declaracion = versionesDeclaradas()): string {
  return [
    `Los tests e2e ${declaracion.version} no son compatibles con las versiones encontradas:`,
    ...problemas.map((p) => `  - ${p}`),
    'Opciones: actualizar los repos (o hacer checkout de los tags SMV_… / SMVUI_… compatibles), usar la version',
    'de los tests que corresponda (tags SMVE2E_…, ver specs/versionado.md) o forzar la corrida con E2E_IGNORAR_VERSIONES=1.',
  ].join('\n');
}

export const describirPar = (par: ParVersiones) => `API ${par.api} · UI ${par.ui}`;
