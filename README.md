# simaveh-e2e

Tests end-to-end de **SiMaVeh** con [Playwright](https://playwright.dev). Recorren la interfaz (`simaveh-ui`) contra la API real (`simaveh`) en un entorno propio y aislado: base Postgres en Docker, API y front levantados por la suite. La base de desarrollo no se toca.

## Requisitos

- Node 26 y npm.
- Docker (con `docker compose`).
- .NET 11 SDK.
- Los repositorios hermanos clonados al lado de este, con sus dependencias instaladas:
  - `../simaveh` (API).
  - `../simaveh-ui` (front, con `npm ci` hecho: la suite usa su Vite).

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

1. `scripts/iniciar-api.mjs`: recrea la base e2e (`docker compose down -v` + `up --wait`, contenedor `simaveh-e2e-postgres`), compila la API en Release en `.api-build/` (para no bloquear el `bin` de desarrollo) y la levanta en el puerto e2e. Al iniciar, la API migra, siembra los datos iniciales y crea la cuenta `admin`/`admin`.
2. `scripts/iniciar-ui.mjs`: levanta el Vite de `simaveh-ui` con el proxy apuntando a la API e2e.
3. El proyecto `setup` (`tests/auth.setup.ts`) crea por API las cuentas `e2e-admin` y `e2e-usuario`, guarda sus sesiones en `.auth/` y crea un registro de cada entidad que no viene sembrada (`.auth/datos-base.json`).
4. Corren los proyectos `sin-sesion`, `admin` y `usuario`.

La primera corrida tarda mas (compilacion de la API). Al terminar, Playwright corta la API y el front; el contenedor de la base queda levantado hasta la proxima corrida, que lo recrea vacio. Para bajarlo: `npm run entorno:bajar`.

### Reutilizar el entorno mientras se escriben tests

Levantar base, API y front en cada corrida lleva tiempo. Con `E2E_REUSAR_ENTORNO=1`, Playwright usa los servidores que ya esten escuchando en los puertos e2e (por ejemplo, de una corrida anterior lanzada a mano con `node scripts/iniciar-api.mjs` y `node scripts/iniciar-ui.mjs`):

```sh
E2E_REUSAR_ENTORNO=1 npx playwright test tests/admin/listado.spec.ts
```

La base se va llenando de datos de corridas anteriores; los tests estan escritos para tolerarlo, pero la corrida que vale es la completa con `npm test`.

## Variables

Se leen de `.env` (copiar `.env.example`). Todas tienen default.

| Variable          | Default         | Uso                                      |
| ----------------- | --------------- | ---------------------------------------- |
| `SIMAVEH_API_DIR` | `../simaveh`    | Repo de la API                           |
| `SIMAVEH_UI_DIR`  | `../simaveh-ui` | Repo del front                           |
| `E2E_DB_PORT`     | `55432`         | Postgres e2e (el de desarrollo usa 5432) |
| `E2E_API_PORT`    | `5180`          | API e2e                                  |
| `E2E_UI_PORT`     | `5174`          | Front e2e (el de desarrollo usa 5173)    |
| `E2E_WORKERS`     | `4`             | Workers en paralelo                      |

## Cobertura

| Carpeta / archivo                 | Que verifica                                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `tests/sin-sesion/login.spec.ts`  | Login, validaciones, credenciales incorrectas, `?volver=`, redirecciones, sesion vencida, tema en el login                          |
| `tests/sin-sesion/sesion.spec.ts` | Cerrar sesion, otras pestanas, cambio de contrasena (aviso y menu), sesion cortada al bloquear o restablecer la cuenta              |
| `tests/admin/layout.spec.ts`      | Header, versiones, menu por grupos y sus 33 links, tema, burger en pantalla chica, "Pagina no encontrada"                           |
| `tests/admin/inicio.spec.ts`      | Saludo, tarjetas de totales, proximos mantenimientos (al dia, vencido y proximo)                                                    |
| `tests/admin/listado.spec.ts`     | Busqueda, orden, paginacion, filas por pagina y estado del listado en la URL                                                        |
| `tests/admin/smoke.spec.ts`       | Las 33 entidades: listado, busqueda, detalle, Editar/Cancelar y Nuevo/Cancelar                                                      |
| `tests/admin/crud/`               | Altas, ediciones y bajas por la UI: textos, numeros, fechas, enums, switches, relaciones simples, abstractas y colecciones, errores |
| `tests/admin/cuentas.spec.ts`     | Administracion de cuentas: alta, validaciones, edicion, bloqueo, restablecer, eliminar, cambio de rol                               |
| `tests/usuario/`                  | Rol Usuario: menu, "Sin acceso", catalogos en lectura, altas de sus datos y aislamiento de los datos de otros usuarios              |

## Defectos conocidos

Los tests que chocan con un defecto real estan marcados con `test.fail` o `test.fixme` y el motivo. Al corregirse, Playwright avisa (un `test.fail` que pasa falla) y hay que quitar la marca.

- **API**: `POST /Marcas(k)/Categorias/$ref` responde 501 (no se puede agregar una categoria desde la marca; desde la categoria si).
- **API**: `PUT /ServiciosReparadores(k)/Vehiculo/$ref` responde 501. Un administrador que crea un servicio suelto con Vehiculo termina con el aviso "No se pudo asignar: Vehiculo". El alta desde el automovil (rol Usuario) funciona.
- **API**: borrar un registro referenciado responde 500 ("Se produjo un error inesperado...") en lugar de un 4xx descriptivo. La UI muestra el error en el modal igual.
- **UI**: 50 y 100 filas por pagina (pendiente conocido de `simaveh-ui`).
