import { expect, test } from '../../../src/fixtures';
import { ENTIDADES, entidad, textoGuardado, textoNuevo } from '../../../src/entidades';
import { CASOS_ESCRITURA, CON_TEST_PROPIO, type Campo } from '../../../src/escrituras';
import { activar, idDelDetalle, notificacion } from '../../../src/paginas/controles';
import { PaginaDetalle } from '../../../src/paginas/detalle';
import { PaginaFormulario } from '../../../src/paginas/formulario';
import { PaginaListado } from '../../../src/paginas/listado';

/**
 * Alta, edicion y baja desde la interfaz de cada entidad sin un test de escritura propio (los datos, en
 * `src/escrituras.ts`). Verifica que lo cargado en el formulario llegue a la API y se muestre en el detalle: textos,
 * numeros con el formato es-AR, enums, interruptores y relaciones simples (tambien a un tipo abstracto).
 */

async function completar(form: PaginaFormulario, campos: Campo[]) {
  for (const campo of campos) {
    if ('texto' in campo) await form.completarTexto(campo.texto, campo.valor);
    else if ('opcion' in campo) await form.elegirEnum(campo.opcion, campo.valor);
    else if ('interruptor' in campo) await activar(form.interruptor(campo.interruptor));
    else if (campo.tipo) await form.elegirRelacionAbstracta(campo.relacion, campo.tipo, campo.valor, campo.busqueda);
    else await form.elegirRelacion(campo.relacion, campo.valor, campo.busqueda);
  }
}

const etiqueta = (campo: Campo) =>
  'texto' in campo
    ? campo.texto
    : 'opcion' in campo
      ? campo.opcion
      : 'interruptor' in campo
        ? campo.interruptor
        : campo.relacion;

async function verificarDetalle(detalle: PaginaDetalle, campos: Campo[]) {
  for (const campo of campos) {
    if ('texto' in campo) await expect(detalle.valor(campo.texto)).toHaveText(campo.muestra ?? campo.valor);
    else if ('opcion' in campo) await expect(detalle.valor(campo.opcion)).toHaveText(campo.valor);
    else if ('interruptor' in campo) await expect(detalle.valor(campo.interruptor)).toHaveText('Sí');
    else await expect(detalle.valor(campo.relacion)).toHaveText(campo.valor);
  }
}

test('cada entidad que se puede escribir tiene un test de escritura', () => {
  const cubiertas = [...CASOS_ESCRITURA.map((c) => c.set), ...CON_TEST_PROPIO].sort();
  const escribibles = ENTIDADES.filter((x) => !x.soloLectura)
    .map((x) => x.set)
    .sort();
  expect(cubiertas).toEqual(escribibles);
});

for (const caso of CASOS_ESCRITURA) {
  const e = entidad(caso.set);

  test(`${e.plural}: alta, edición y baja desde la interfaz`, async ({ page, apiAdmin }) => {
    const datos = await caso.preparar({ api: apiAdmin });
    const listado = new PaginaListado(page, e);
    const form = new PaginaFormulario(page, e);
    const detalle = new PaginaDetalle(page, e);

    // Alta.
    await listado.ir();
    await listado.botonNuevo.click();
    await expect(form.titulo).toHaveText(textoNuevo(e));
    await completar(form, datos.alta);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(e, 'cread'))).toBeVisible();
    const id = await idDelDetalle(page, e.slug);
    await expect(detalle.titulo).toHaveText(datos.titulo);
    await verificarDetalle(detalle, datos.alta);
    expect((await apiAdmin.obtenerRespuesta(e.set, id)).status()).toBe(200);

    // Edicion.
    await detalle.editar.click();
    await expect(form.titulo).toHaveText(`Editar ${e.singular.toLowerCase()}`);
    await completar(form, datos.edicion);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(e, 'actualizad'))).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/${e.slug}/${id}$`));
    await expect(detalle.titulo).toHaveText(datos.tituloEditado);
    await verificarDetalle(detalle, datos.edicion);
    // Lo que no se edito se conserva (las relaciones incluidas).
    const editadas = new Set(datos.edicion.map(etiqueta));
    await verificarDetalle(
      detalle,
      datos.alta.filter((campo) => !editadas.has(etiqueta(campo))),
    );

    // Baja.
    await detalle.eliminarConfirmando();
    await expect(notificacion(page, textoGuardado(e, 'eliminad'))).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/${e.slug}$`));
    expect((await apiAdmin.obtenerRespuesta(e.set, id)).status()).toBe(404);
  });
}
