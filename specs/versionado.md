# Versionado

## Politica

- [Semantic Versioning](https://semver.org/lang/es/), con la version en `package.json`.
- En desarrollo inicial (`0.y.z`):
  - **MINOR** cuando se agrega cobertura o cuando la suite se adapta a una version nueva de la API o la UI (cambia la compatibilidad).
  - **PATCH** para correcciones de tests que no cambian la compatibilidad.
- Al publicar una version se crea el tag `SMVE2E_<MAYOR>.<MENOR>.<PARCHE>`, en linea con `SMV_` (API) y `SMVUI_` (UI).

## Compatibilidad

Cada version de los tests declara, en `package.json`, los rangos [semver](https://github.com/npm/node-semver#ranges) de la API y la UI contra los que fue escrita y probada:

```json
"version": "0.7.0",
"compatibilidad": { "api": "~0.15.0", "ui": "~0.12.0" }
```

`~0.13.0` acepta los parches de la 0.13 (`>=0.13.0 <0.14.0`): un parche no deberia cambiar lo que la suite verifica. La excepcion es un parche que corrige un defecto registrado: la suite deja de esperar la falla, asi que el rango arranca en ese parche (por ejemplo, `~0.12.1` en la 0.2.0, porque la API 0.12.1 corrige D-001 a D-003). Una version MINOR nueva de la API o la UI exige revisar los tests y declarar el rango nuevo.

La suite lo verifica dos veces (`src/versiones.ts`):

1. **Al cargar la config**, con las versiones del codigo fuente: `<Version>` de `simaveh/Directory.Build.props` y `version` de `simaveh-ui/package.json`. Si no entran en los rangos, la corrida aborta antes de levantar el entorno.
2. **Proyecto `versiones`**, con lo que realmente corre: `GET /version` de la API y la version de la UI. Si no es compatible, falla y Playwright saltea todo lo demas. Cubre los servidores reutilizados con `E2E_REUSAR_ENTORNO`.

Con `E2E_IGNORAR_VERSIONES=1` la suite corre igual. La incompatibilidad queda como advertencia en la consola y como anotacion del test de `versiones`. Sirve para adaptar la suite a una version nueva.

Cada corrida deja en el reporte HTML (metadata) la version de los tests y las de la API y la UI contra las que corrio.

## Flujo ante una version nueva de la API o la UI

1. Correr con `E2E_IGNORAR_VERSIONES=1` y revisar las fallas.
2. Adaptar los tests a los cambios de comportamiento (verificandolos contra las specs de ese repo).
3. Si un `test.fail` empezo a pasar, el defecto se corrigio: quitar la marca y actualizar [defectos.md](defectos.md).
4. Subir la version de los tests y los rangos de `compatibilidad`.
5. Agregar la fila al historial.

Para probar una version vieja de la API o la UI, se usa la version de los tests cuyo rango la incluye (checkout del tag `SMVE2E_…`).

## Historial

| Version   | Fecha      | API     | UI      | Contenido                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------- | ---------- | ------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0.1.0     | 2026-12-07 | ~0.12.0 | ~0.7.0  | Suite inicial: entorno aislado (Postgres en Docker, API y front levantados por la suite), sesion, layout y menu, inicio y proximos mantenimientos, listado, smoke de las 33 entidades, CRUD representativo, cuentas y rol Usuario. Registro de defectos (D-001 a D-004) y verificacion de compatibilidad de versiones.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **0.2.0** | 2026-12-10 | ~0.12.1 | ~0.8.0  | Adaptacion a la UI 0.8.0 (Angular + Angular Material): page objects con los controles de Material (selects, autocompletado, fecha y hora, interruptores, notificaciones), `ng serve` en `scripts/iniciar-ui.mjs` (sigue levantando Vite para las versiones React). Defectos D-005 a D-007 (regresiones de la migracion). D-001 a D-007 corregidos (API 0.12.1 y UI 0.8.0): sin marcas `test.fail`, y los tests de D-003 y D-004 verifican el comportamiento nuevo (409 con su mensaje; 10 y 25 filas). La UI 0.7 (React) queda cubierta por la 0.1.0.                                                                                                                                                                                                                                            |
| **0.3.0** | 2026-12-19 | ~0.12.1 | ~0.9.0  | Adaptacion a la UI 0.9.0 (Material nativo): paginador, notificaciones y listas de Material, y campo de fecha y hora del navegador. Verificaciones nuevas: el error aparece al salir del campo, y borrar una relacion ya asignada da "Campo obligatorio." sin guardar, y los años van sin separador de miles. Los page objects esperan a que el dialogo tome el foco antes de escribir. La UI 0.8 queda cubierta por la 0.2.0.                                                                                                                                                                                                                                                                                                                                                                    |
| **0.4.0** | 2026-12-19 | ~0.13.0 | ~0.9.0  | Compatibilidad con la API 0.13.0, que arranca con modelos, repuestos, kits, neumaticos y entidades reparadoras ya cargados. Sin cambios en los tests: crean sus propios datos con nombres unicos y no dependen de catalogos vacios. La API 0.12 queda cubierta por la 0.3.0.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **0.5.0** | 2026-12-20 | ~0.13.0 | ~0.10.0 | Adaptacion a la UI 0.10.0 (busqueda por relaciones, numeros y fechas): `tests/admin/busqueda.spec.ts` busca por el texto de una relacion, por relaciones a tipos abstractos (patente del vehiculo, codigo del repuesto o nombre del kit), por enteros con y sin puntos de miles y por fechas `dd/mm/aaaa` (con el borde del dia); `tests/usuario/busqueda.spec.ts` verifica que la busqueda por relaciones respeta la propiedad. Se ajustan dos tests de `listado.spec.ts`: Localidades tambien encuentra por el Partido, y Presiones de neumatico se busca por el modelo del neumatico. La UI 0.9 queda cubierta por la 0.4.0.                                                                                                                                                                  |
| **0.6.0** | 2026-12-20 | ~0.14.0 | ~0.11.0 | Adaptacion a la UI 0.11.0 y la API 0.14.0 (reglas de validacion en el contrato): los errores que antes llegaban de la API al guardar ahora los muestra el formulario antes de enviar. En `automoviles-y-servicios.spec.ts`: textos obligatorios, minimo inclusivo y exclusivo ("Tiene que ser mayor que 1890."), la fecha de fin de un servicio en los dos campos (`x-simaveh-comparaciones`) y "Completa al menos uno" en la periodicidad (`x-simaveh-al-menos-uno`), verificando que no se envio nada (`registrarEscrituras`). En `marcas.spec.ts`, el nombre obligatorio se valida en la interfaz, y el error de la API en "No se pudo guardar" se simula con `page.route` (las reglas que la interfaz conoce ya no llegan a la API). La UI 0.10 y la API 0.13 quedan cubiertas por la 0.5.0. |
| **0.7.0** | 2026-12-20 | ~0.15.0 | ~0.12.0 | Compatibilidad con la API 0.15.0 y la UI 0.12.0, que publican y toman del contrato el maximo de elementos por respuesta (`x-simaveh-tamanio-pagina`, 25). Sin cambios en los tests: el comportamiento visible es el mismo, y `listado.spec.ts` ya verifica que se ofrecen 10 y 25 filas y que un `tam=50` pasa a 25. La API 0.14 y la UI 0.11 quedan cubiertas por la 0.6.0.                                                                                                                                                                                                                                                                                                                                                                                                                     |
