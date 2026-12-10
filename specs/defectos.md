# Defectos encontrados

Defectos de la API (`simaveh`) o del front (`simaveh-ui`) que encontro la suite e2e. Este repo no los corrige: los registra, los informa y deja un test que los pone en evidencia.

## Resumen

| Id    | Componente | Detectado en | Estado  | Titulo                                                                  |
| ----- | ---------- | ------------ | ------- | ----------------------------------------------------------------------- |
| D-001 | API        | API 0.12.0   | Abierto | No se puede agregar una categoria desde la marca (`$ref` → 501)         |
| D-002 | API        | API 0.12.0   | Abierto | No se puede asignar el vehiculo de un servicio reparador (`$ref` → 501) |
| D-003 | API        | API 0.12.0   | Abierto | Borrar un registro referenciado responde 500                            |
| D-004 | API + UI   | UI 0.7.0     | Abierto | El listado ofrece 50 y 100 filas, pero la API devuelve a lo sumo 25     |
| D-005 | UI         | UI 0.8.0     | Abierto | Al elegir una relacion, el selector muestra el Id en lugar del texto    |
| D-006 | UI         | UI 0.8.0     | Abierto | Obligatorios de numeros y relaciones: no muestran el mensaje al guardar |
| D-007 | UI         | UI 0.8.0     | Abierto | Una pestaña en /login no entra cuando otra pestaña inicia sesion        |

## D-001: no se puede agregar una categoria desde la marca

- **Componente**: API, `MarcasController.CreateRef`.
- **Detectado en**: API 0.12.0 / UI 0.7.0, tests e2e 0.1.0.
- **Estado**: Abierto.
- **Reproducir**:
  1. Como Administrador, abrir el detalle de una marca.
  2. En la tarjeta "Categorias", elegir una categoria y pulsar "Agregar".
  - Por API: `POST /simaveh/Marcas(k)/Categorias/$ref` con `{"@odata.id": ".../CategoriasMarca(c)"}`.
- **Esperado**: 204 y la categoria aparece en la tarjeta.
- **Obtenido**: 501. La UI muestra la notificacion de error y la categoria no se agrega.
- **Causa probable**: `CreateRef` compara `navigationProperty` con el nombre del entity set (`"CategoriasMarca"`) en lugar del de la navegacion (`"Categorias"`).
- **Impacto**: la relacion se puede crear desde el otro lado (detalle de la categoria → "Marcas"), que responde 204.
- **Test**: `tests/admin/crud/marcas.spec.ts` › "agregar una categoría desde el detalle de la marca" (`test.fail`).

## D-002: no se puede asignar el vehiculo de un servicio reparador

- **Componente**: API, `ServiciosReparadoresController.CreateRef`.
- **Detectado en**: API 0.12.0 / UI 0.7.0, tests e2e 0.1.0.
- **Estado**: Abierto.
- **Reproducir**:
  - Como Administrador, crear o editar un servicio reparador eligiendo un "Vehiculo" (Automovil) en el formulario.
  - Por API: `PUT /simaveh/ServiciosReparadores(k)/Vehiculo/$ref` con `{"@odata.id": ".../Automoviles(a)"}`.
- **Esperado**: 204 y el servicio queda vinculado al vehiculo.
- **Obtenido**: 501. En el alta, el servicio se crea pero la UI avisa "No se pudo asignar: Vehiculo" y deja el formulario de edicion abierto; en la edicion, "No se pudo guardar".
- **Causa probable**: `CreateRef` compara `navigationProperty` (`"Vehiculo"`) con el nombre de coleccion del tipo `Vehiculo`.
- **Impacto**: el rol Usuario no lo sufre, porque crea el servicio desde el padre (`POST /Automoviles(a)/ServiciosReparadores`), que funciona. Un Administrador no puede vincular un servicio suelto a un vehiculo ni cambiarle el vehiculo.
- **Test**: `tests/admin/crud/automoviles-y-servicios.spec.ts` › "asignar el vehículo de un servicio desde el formulario" (`test.fail`).

Las demas asignaciones (23 colecciones y 38 relaciones simples) se probaron por API en la version donde se detecto y responden 204.

## D-003: borrar un registro referenciado responde 500

- **Componente**: API (manejo de la violacion de clave foranea al borrar).
- **Detectado en**: API 0.12.0 / UI 0.7.0, tests e2e 0.1.0.
- **Estado**: Abierto.
- **Reproducir**: como Administrador, eliminar una marca que tiene un grupo de modelo. Por API: `DELETE /simaveh/Marcas(k)`.
- **Esperado**: un 4xx (por ejemplo 409) con un mensaje que explique que el registro esta en uso.
- **Obtenido**: 500 con "Se produjo un error inesperado...". El registro no se borra.
- **Impacto**: la UI muestra el error en el modal de eliminar, pero el mensaje no dice por que no se pudo.
- **Tests**:
  - `tests/admin/crud/marcas.spec.ts` › "la API rechaza borrar una marca referenciada con un error del cliente (4xx)" (`test.fail`).
  - El comportamiento de la UI ante el rechazo se verifica en "si la API rechaza la baja, el error se muestra en el modal".

## D-004: el listado ofrece 50 y 100 filas por pagina, pero la API devuelve a lo sumo 25

- **Componente**: API (limite de pagina) + UI (opciones de "Filas por pagina"). Ya figura como pendiente en `simaveh-ui/specs/pendientes.md` ("A verificar"); la suite lo confirma.
- **Detectado en**: API 0.12.0 / UI 0.7.0, tests e2e 0.1.0.
- **Estado**: Abierto (falta decidir si la API sube su limite o el listado se limita a 10 y 25).
- **Reproducir**: en el listado de Localidades, elegir 50 filas por pagina.
- **Esperado**: 50 filas.
- **Obtenido**: 25 filas. La pagina siguiente saltea registros (`$skip` de 50).
- **Test**: `tests/admin/listado.spec.ts` › "50 filas por página muestran esa cantidad de registros" (`test.fail`).

## D-005: al elegir una relacion, el selector muestra el Id en lugar del texto

- **Componente**: UI, `app-entity-select` (autocompletado de Material).
- **Detectado en**: UI 0.8.0 (migracion a Angular) / API 0.12.0, tests e2e 0.2.0. Regresion: en la UI 0.7.0 no pasaba.
- **Estado**: Abierto.
- **Reproducir**: en "Nuevo grupo de modelo", escribir "Peugeot" en "Marca" y elegir la opcion.
- **Esperado**: el campo muestra "Peugeot".
- **Obtenido**: el campo muestra "492" (la clave). Igual en las colecciones del detalle ("Buscar para agregar...") y en las relaciones a tipos abstractos. Al abrir una edicion, el valor ya asignado se muestra bien; el problema aparece al elegir.
- **Causa probable**: el `mat-autocomplete` no tiene `displayWith`, asi que el input toma el `value` de la opcion (la clave).
- **Impacto**: solo de presentacion: lo que se guarda es correcto (el detalle muestra la relacion elegida). Pero quien carga no ve que eligio.
- **Tests**: los que eligen una relacion y verifican el campo (`elegirEnBuscador` en `src/paginas/controles.ts`): 11 tests de `tests/admin/crud/`.

## D-006: los obligatorios numericos y de relaciones no muestran el mensaje al guardar

- **Componente**: UI, controles propios `app-number-input` y `app-entity-select` (el error no llega al `mat-form-field`).
- **Detectado en**: UI 0.8.0 / API 0.12.0, tests e2e 0.2.0. Regresion.
- **Estado**: Abierto.
- **Reproducir**:
  - "Nuevo automovil" vacio → "Guardar".
  - "Nueva cuenta" con rol Usuario y sin persona → "Guardar".
  - Con rol Usuario: "Nuevo servicio de reparador" sin "Vehiculo", o "Nuevo mantenimiento" sin "Servicio reparador" → "Guardar".
- **Esperado**: "Campo obligatorio." debajo de cada numero obligatorio y de la relacion padre, y "Una cuenta con rol Usuario tiene que estar vinculada a una persona." en la cuenta (specs/07 y 08 de la UI).
- **Obtenido**: no se envia nada a la API (la validacion funciona), pero no aparece ningun mensaje ni el campo se marca en rojo: el boton parece no hacer nada. Los campos de texto (`matInput` directo, por ejemplo el login) si muestran sus mensajes.
- **Tests**: `automoviles-y-servicios.spec.ts` › "obligatorios del contrato y reglas del dominio que valida la API", `cuentas.spec.ts` › "validaciones del alta en la interfaz y errores de la API en el modal", `tests/usuario/mis-datos.spec.ts` › "crea un servicio desde su automovil…" y "crea un mantenimiento desde su servicio". Sin esos mensajes, el resto de cada test pasa.

## D-007: una pestaña en /login no entra cuando otra pestaña inicia sesion

- **Componente**: UI, `LoginPage`.
- **Detectado en**: UI 0.8.0 / API 0.12.0, tests e2e 0.2.0. Regresion.
- **Estado**: Abierto.
- **Reproducir**: abrir dos pestañas en `/login?volver=/marcas` y `/login?volver=/provincias`; iniciar sesion en la primera.
- **Esperado**: la segunda va a `/provincias` ("Con sesion abierta, `/login` redirige directo al destino", specs/03 de la UI). La UI 0.7.0 lo hacia: la pantalla de login redirigia apenas habia cuenta.
- **Obtenido**: la segunda queda en el login. Lee la cuenta nueva (evento `storage`), pero la redireccion solo la hace el guard al navegar o el propio envio del formulario.
- **Test**: `tests/sin-sesion/sesion.spec.ts` › "iniciar sesión en una pestaña la abre en las demás".

## Reglas

- Cada defecto nuevo recibe el proximo id (`D-005`, ...) y una seccion con el formato de las anteriores.
- El test que lo pone en evidencia se marca con `test.fail(true, 'D-NNN (specs/defectos.md): …')`, o `test.fixme` si no se puede ejecutar. El mensaje empieza con el id.
- Excepcion: las regresiones de una version todavia no publicada (D-005 a D-007, de la migracion a Angular) no se marcan; sus tests quedan fallando hasta que se corrijan. Si la version se publica con el defecto, se marcan.
- Cuando se corrige, el `test.fail` empieza a fallar ("expected to fail, but passed"). En ese momento:
  1. se quita la marca;
  2. el estado pasa a "Corregido en <componente> <version> (tests e2e <version>)";
  3. se ajusta el rango de compatibilidad ([versionado.md](versionado.md)).
- Los defectos no se borran: quedan como historial.
