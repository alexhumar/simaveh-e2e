# AGENTS.md

Guia para agentes de IA (y personas) que trabajan en este repositorio. Complementa al [README](README.md): aca va lo que no se deduce leyendo el codigo.

## Proyecto

Tests end-to-end de **SiMaVeh** con Playwright + TypeScript. Prueban el front (`../simaveh-ui`) contra la API real (`../simaveh`) en un entorno aislado que levanta la propia suite (ver README). Este repo **no modifica** los otros dos: si un test encuentra un defecto, se marca con `test.fail`/`test.fixme` con el motivo, se lista en el README y se informa.

Idioma: nombres de tests, comentarios y docs en **espanol**. Los textos que se buscan en pantalla van tal cual los muestra la UI (con tildes).

## Comandos

**Para validar un cambio**: `npm run typecheck && npm run lint && npm run format:check` y correr los tests tocados. Antes de dar algo por terminado, `npm test` completo (base recreada).

Mientras se escribe, `E2E_REUSAR_ENTORNO=1 npx playwright test <archivo>` evita levantar el entorno cada vez (requiere los servidores e2e ya levantados).

## Reglas

- **Nunca** apuntar a la base, API o front de desarrollo (5432, 5173 o la API de `launchSettings`). Todo pasa por los puertos e2e de `src/entorno.ts`.
- No commitear `.env`, `.auth/`, `.api-build/` ni los reportes.
- **Defectos**: toda falla por un defecto real de la API o la UI se registra en [specs/defectos.md](specs/defectos.md) con el proximo id (`D-NNN`), y el test se marca con `test.fail(true, 'D-NNN (specs/defectos.md): …')`. Cuando un `test.fail` empieza a pasar, el defecto se corrigio: quitar la marca y actualizar su estado.
- **Versiones**: `package.json` declara la version de los tests y la `compatibilidad` (rangos semver de la API y la UI). Adaptar la suite a otra version de la API o la UI implica subir la version, ajustar los rangos y agregar la fila al historial de [specs/versionado.md](specs/versionado.md). Para correr contra versiones fuera de rango mientras se adapta: `E2E_IGNORAR_VERSIONES=1`.
- Specs de referencia: `simaveh-ui/specs/` (pantallas, textos, permisos, presentacion por entidad) y `simaveh/specs/` (dominio y API). Los tests verifican lo que dicen las specs; si el comportamiento difiere, se decide con el usuario si es defecto.

## Estructura

- `playwright.config.ts`: proyectos `versiones` → `setup` → `sin-sesion`, `admin`, `usuario` (cada uno toma su carpeta de `tests/` y su `storageState`), y `admin-escrituras` (`tests/admin/crud/escrituras.spec.ts`) despues de `admin`: escribe catalogos que los tests de listado usan como datos estables. Si falla un test de `admin`, Playwright no lo corre.
- `src/entorno.ts`: puertos, URLs, rutas y cuentas e2e. `src/versiones.ts`: lectura y verificacion de la compatibilidad de versiones.
- `specs/`: defectos encontrados y versionado de la suite.
- `src/api/cliente.ts`: `ApiSimaveh`, cliente OData/auth para **preparar** datos. `src/api/fabricas.ts`: creacion de entidades con sus dependencias y los datos base del setup.
- `src/fixtures.ts`: `apiAdmin`, `apiUsuario`, `datosBase` y `crearCuenta` (cuenta descartable con sesion propia, se borra al terminar).
- `src/escrituras.ts`: datos del CRUD guiado por datos (`tests/admin/crud/escrituras.spec.ts`): alta, edicion y baja por la UI de cada entidad sin un test de escritura propio.
- `src/entidades.ts`: catalogo de las 33 entidades (set, slug, singular/plural, genero, grupo del menu). Debe coincidir con `simaveh-ui/src/entities/config.ts` y `specs/09`.
- `src/paginas/`: page objects (login, layout, listado, detalle, formulario, cuentas, inicio) y `controles.ts` con la interaccion de los componentes de Angular Material.

## Convenciones

- **Preparar por API, probar por UI**: lo que no es objeto del test (dependencias, otro usuario, datos vencidos) se crea con `apiAdmin`/`apiUsuario`/fabricas; por la UI solo se hace lo que se verifica.
- **Datos unicos**: nombres con `unico('Marca')` y patentes con `patente()`. Los tests corren en paralelo y la base no se limpia entre tests: no depender de totales exactos de entidades compartidas (comparar contra la API, o usar una cuenta propia con `crearCuenta`).
- Los tests que cambian la contrasena, bloquean, restablecen o borran una cuenta usan una cuenta descartable: invalidan el token de esa cuenta.
- **Locators** por rol, label o texto visible (`getByRole`, `getByLabel`). Nada de clases generadas; los pocos selectores de Material (`mat-card`, `mat-form-field`/`mat-error`, `mat-paginator`, `mat-snack-bar-container`) solo dentro de los page objects.
- Esperar estados, no tiempos: `expect(...).toHaveText/toHaveURL/toHaveCount`. Las acciones que disparan una carga (ordenar, paginar, buscar) esperan su efecto en el page object.
- Angular Material, resumido (detalle en `src/paginas/controles.ts` y `formulario.ts`). La suite 0.1.0 (tag `SMVE2E_0.1.0`) es la de la UI React + Mantine.
  - `mat-select` (enums, rol, filas por pagina): `combobox` cuyo valor es su texto (`toHaveText`, no `toHaveValue`).
  - Relaciones (`app-entity-select`): `combobox` con autocompletado + `option`. Se le da foco (la etiqueta flotante tapa el centro del campo vacio) y se espera una unica opcion antes del click.
  - Fecha y hora: `input type="datetime-local"`, por su etiqueta; se llena con `fill('aaaa-mm-ddThh:mm')`.
  - Paginador (`Paginador` en `controles.ts`): el rango ("1 – 25 de 312") es `role="status"`. El selector de filas se abre con el teclado: el area tactil de Material lo tapa y un click no le llega.
  - Relacion a tipo abstracto: `radiogroup` "Tipo de <etiqueta>" con radios, y el `combobox` con la etiqueta.
  - Numeros: `textbox` con miles `.` y decimal `,`. Interruptores: `switch`, con `activar()` (click y esperar el estado, que Angular aplica un instante despues).
  - Notificaciones: `mat-snack-bar-container` (el `role="status"` tambien lo usa el paginador). Angular deja espacios alrededor de los textos interpolados: las regex con `^`/`$` toleran `\s*`.
- Fechas y numeros se comparan con el formato es-AR (`fechaCorta` en `src/datos.ts`); el navegador corre con locale `es-AR` y zona `America/Argentina/Buenos_Aires`.
- Edicion de archivos por script: en `String.replace` un reemplazo con `$'` o `` $` `` inserta texto; usar Edit/Write o una funcion como reemplazo. Cuidado con las barras invertidas de los regex al pasar por la shell.

## Agregar o cambiar una entidad

1. Actualizar `ENTIDADES` en `src/entidades.ts` (y `GRUPOS_MENU` si cambia el menu). El smoke y los tests de menu la toman solos.
2. Si no viene sembrada, agregar su creacion a `crearDatosBase` (`src/api/fabricas.ts`) para que el smoke tenga un registro.
3. Si se puede escribir, agregar su caso en `CASOS_ESCRITURA` (`src/escrituras.ts`): campos del alta y de la edicion, y una relacion simple si tiene. Si tiene un tipo de campo o una regla nuevos, ademas un test propio en `tests/admin/crud/`; si ese test ya hace alta, edicion y baja, la entidad va en `CON_TEST_PROPIO` en lugar de tener caso. `escrituras.spec.ts` falla si una entidad que se puede escribir no esta en ninguna de las dos listas.
4. Si la puede gestionar el rol Usuario, revisar `MIS_DATOS` y `tests/usuario/`.
