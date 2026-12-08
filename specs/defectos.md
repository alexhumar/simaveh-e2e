# Defectos encontrados

Defectos de la API (`simaveh`) o del front (`simaveh-ui`) que encontro la suite e2e. Este repo no los corrige: los registra, los informa y deja un test que los pone en evidencia.

## Resumen

| Id    | Componente | Detectado en | Estado  | Titulo                                                                  |
| ----- | ---------- | ------------ | ------- | ----------------------------------------------------------------------- |
| D-001 | API        | API 0.12.0   | Abierto | No se puede agregar una categoria desde la marca (`$ref` → 501)         |
| D-002 | API        | API 0.12.0   | Abierto | No se puede asignar el vehiculo de un servicio reparador (`$ref` → 501) |
| D-003 | API        | API 0.12.0   | Abierto | Borrar un registro referenciado responde 500                            |
| D-004 | API + UI   | UI 0.7.0     | Abierto | El listado ofrece 50 y 100 filas, pero la API devuelve a lo sumo 25     |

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

## Reglas

- Cada defecto nuevo recibe el proximo id (`D-005`, ...) y una seccion con el formato de las anteriores.
- El test que lo pone en evidencia se marca con `test.fail(true, 'D-NNN (specs/defectos.md): …')`, o `test.fixme` si no se puede ejecutar. El mensaje empieza con el id.
- Cuando se corrige, el `test.fail` empieza a fallar ("expected to fail, but passed"). En ese momento:
  1. se quita la marca;
  2. el estado pasa a "Corregido en <componente> <version> (tests e2e <version>)";
  3. se ajusta el rango de compatibilidad ([versionado.md](versionado.md)).
- Los defectos no se borran: quedan como historial.
