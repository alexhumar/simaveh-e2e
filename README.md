# simaveh-e2e

Tests end-to-end de **SiMaVeh** con [Playwright](https://playwright.dev). Recorren la interfaz (`simaveh-ui`) contra la API real (`simaveh`) en un entorno propio y aislado: base Postgres en Docker, API y front levantados por la suite. La base de desarrollo no se toca.

## Requisitos

- Node 26 y npm.
- Docker (con `docker compose`).
- .NET 11 SDK.
- Los repositorios hermanos clonados al lado de este, con sus dependencias instaladas:
  - `../simaveh` (API).
  - `../simaveh-ui` (front, con `npm ci` hecho: la suite usa su `ng serve`).

Si los repos estan en otro lugar, se indica en `.env` (ver [Variables](#variables)).

## Instalacion

```sh
npm ci
npx playwright install chromium
```

## Uso

| Comando                 | Uso                                       |
| ----------------------- | ----------------------------------------- |
| `npm test`              | Levanta el entorno y corre toda la suite  |
| `npm run test:ui`       | Modo interactivo de Playwright            |
| `npm run test:headed`   | Corre con el navegador visible            |
| `npm run report`        | Abre el reporte HTML de la ultima corrida |
| `npm run typecheck`     | `tsc --noEmit`                            |
| `npm run lint`          | oxlint                                    |
| `npm run format`        | Prettier                                  |
| `npm run entorno:bajar` | Baja la base e2e y borra su volumen       |

Para correr una parte:

```sh
npx playwright test tests/admin/crud/marcas.spec.ts   # un archivo
npx playwright test --project=usuario                  # un proyecto (sin-sesion, admin, usuario)
npx playwright test -g "Monedas"                       # por nombre
```

### Que hace `npm test`

0. Verifica que las versiones de `../simaveh` y `../simaveh-ui` sean compatibles con esta version de los tests (ver [Versiones y compatibilidad](#versiones-y-compatibilidad)).
1. `scripts/iniciar-api.mjs`: recrea la base e2e (`docker compose down -v` + `up --wait`, contenedor `simaveh-e2e-postgres`), compila la API en Release en `.api-build/` (para no bloquear el `bin` de desarrollo) y la levanta en el puerto e2e, sin el limite de intentos de login y con tokens de acceso de 240 minutos (las sesiones compartidas de la suite no se renuevan en paralelo). Al iniciar, la API migra, siembra los datos iniciales y crea la cuenta `admin`/`admin`.
2. `scripts/iniciar-ui.mjs`: levanta `simaveh-ui` en modo desarrollo (`ng serve`; Vite en las versiones React, hasta la 0.7) con el proxy apuntando a la API e2e.
3. El proyecto `versiones` repite la verificacion contra la API y la UI levantadas. Despues, el proyecto `setup` (`tests/auth.setup.ts`) crea por API las cuentas `e2e-admin` y `e2e-usuario`, guarda sus sesiones en `.auth/` y crea un registro de cada entidad que no viene sembrada (`.auth/datos-base.json`).
4. Corren los proyectos `sin-sesion`, `admin` y `usuario`. Despues de `admin` corre `admin-escrituras` (el CRUD guiado por datos), que escribe catalogos que los tests de listado necesitan estables.

La primera corrida tarda mas (compilacion de la API). Al terminar, Playwright corta la API y el front; el contenedor de la base queda levantado hasta la proxima corrida, que lo recrea vacio. Para bajarlo: `npm run entorno:bajar`.

### Reutilizar el entorno mientras se escriben tests

Levantar base, API y front en cada corrida lleva tiempo. Con `E2E_REUSAR_ENTORNO=1`, Playwright usa los servidores que ya esten escuchando en los puertos e2e (por ejemplo, de una corrida anterior lanzada a mano con `node scripts/iniciar-api.mjs` y `node scripts/iniciar-ui.mjs`):

```sh
E2E_REUSAR_ENTORNO=1 npx playwright test tests/admin/listado.spec.ts
```

La base se va llenando de datos de corridas anteriores; los tests estan escritos para tolerarlo, pero la corrida que vale es la completa con `npm test`.

## Variables

Se leen de `.env` (copiar `.env.example`). Todas tienen default.

| Variable                | Default         | Uso                                            |
| ----------------------- | --------------- | ---------------------------------------------- |
| `SIMAVEH_API_DIR`       | `../simaveh`    | Repo de la API                                 |
| `SIMAVEH_UI_DIR`        | `../simaveh-ui` | Repo del front                                 |
| `E2E_DB_PORT`           | `55432`         | Postgres e2e (el de desarrollo usa 5432)       |
| `E2E_API_PORT`          | `5180`          | API e2e                                        |
| `E2E_UI_PORT`           | `5174`          | Front e2e (el de desarrollo usa 5173)          |
| `E2E_WORKERS`           | `4`             | Workers en paralelo                            |
| `E2E_IGNORAR_VERSIONES` | (vacia)         | Corre aunque las versiones no sean compatibles |

## Cobertura

| Carpeta / archivo                 | Que verifica                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/sin-sesion/login.spec.ts`  | Login, validaciones, credenciales incorrectas, `?volver=`, redirecciones, sesion con el refresco vencido, tema en el login                                                                                                                                                                                                                                                                                                                                                                                        |
| `tests/sin-sesion/sesion.spec.ts` | Cerrar sesion (revoca el refresco), renovacion de la sesion (token vencido o rechazado, refresco ya canjeado), otras pestanas, cambio de contrasena (aviso y menu), sesion cortada al bloquear o restablecer la cuenta                                                                                                                                                                                                                                                                                            |
| `tests/admin/layout.spec.ts`      | Header, versiones, menu por grupos y sus 33 links, tema, burger en pantalla chica, "Pagina no encontrada"                                                                                                                                                                                                                                                                                                                                                                                                         |
| `tests/admin/inicio.spec.ts`      | Saludo, tarjetas de totales, proximos mantenimientos (al dia, vencido y proximo)                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `tests/admin/listado.spec.ts`     | Busqueda, orden, paginacion, filas por pagina y estado del listado en la URL                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `tests/admin/busqueda.spec.ts`    | Busqueda por el texto de las relaciones (incluidas las de tipos abstractos), por numeros enteros y por fechas                                                                                                                                                                                                                                                                                                                                                                                                     |
| `tests/admin/smoke.spec.ts`       | Las 33 entidades: listado, busqueda, detalle, Editar/Cancelar y Nuevo/Cancelar; los catalogos de solo lectura, sin esas acciones y con "Sin acceso" por URL                                                                                                                                                                                                                                                                                                                                                       |
| `tests/admin/crud/`               | Altas, ediciones y bajas por la UI en las 31 entidades que se pueden escribir (las que no tienen un test propio, en `escrituras.spec.ts`, guiado por los datos de `src/escrituras.ts`): textos, numeros, fechas, enums, switches, relaciones simples, abstractas y colecciones. Reglas del dominio del contrato validadas antes de enviar (obligatorios, minimos, fechas de un servicio, plazos de la periodicidad) y las que controla la API al guardar (monedas distintas, periodicidades sin repetir), errores |
| `tests/admin/cuentas.spec.ts`     | Administracion de cuentas: alta, validaciones, edicion, bloqueo, restablecer, eliminar, cambio de rol                                                                                                                                                                                                                                                                                                                                                                                                             |
| `tests/usuario/`                  | Rol Usuario: menu, "Sin acceso", catalogos en lectura, altas de sus datos y aislamiento de los datos de otros usuarios                                                                                                                                                                                                                                                                                                                                                                                            |

## Versiones y compatibilidad

Cada version de los tests declara en `package.json` con que versiones de la API y la UI es compatible (rangos semver):

```json
"version": "0.16.0",
"compatibilidad": { "api": "~0.23.0", "ui": "~0.15.0" }
```

Si `../simaveh` o `../simaveh-ui` estan en una version fuera de esos rangos, la corrida aborta antes de levantar el entorno con un mensaje que dice que se encontro y que se esperaba. El proyecto `versiones` repite la verificacion contra la API y la UI que realmente corren. Para correr igual (por ejemplo, al adaptar la suite a una version nueva): `E2E_IGNORAR_VERSIONES=1 npm test`. El reporte HTML registra contra que versiones corrio.

Politica, flujo de actualizacion e historial: [specs/versionado.md](specs/versionado.md).

## Defectos conocidos

Los defectos de la API y la UI que encontro la suite estan en [specs/defectos.md](specs/defectos.md), con id, como reproducirlos y el test que los cubre (marcado con `test.fail` y el id). Cuando uno se corrige, Playwright avisa: el `test.fail` empieza a fallar y hay que quitar la marca.
