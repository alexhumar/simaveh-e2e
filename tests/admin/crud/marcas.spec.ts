import { expect, test } from '../../../src/fixtures';
import { crearCategoriaMarca, crearGrupoModelo, crearMarca } from '../../../src/api/fabricas';
import { unico } from '../../../src/datos';
import { entidad, textoGuardado, textoNuevo } from '../../../src/entidades';
import { elegirEnBuscador, idDelDetalle, notificacion } from '../../../src/paginas/controles';
import { PaginaDetalle } from '../../../src/paginas/detalle';
import { PaginaFormulario } from '../../../src/paginas/formulario';
import { PaginaListado } from '../../../src/paginas/listado';

const MARCAS = entidad('Marcas');
// MensajesApi.BorradoConRelaciones de la API 0.17.0 (409 al borrar un registro referenciado): dice que lo bloquea.
const MENSAJE_REGISTRO_EN_USO =
  'No se puede borrar porque está relacionado con: grupos de modelo. Primero hay que quitar o reasignar esas relaciones.';

// Entidad con un campo de texto y una coleccion (Categorías) que se agrega y quita desde el detalle.
test.describe('Marcas: CRUD y colección', () => {
  test('alta, edición y baja desde la interfaz', async ({ page, apiAdmin }) => {
    const nombre = unico('Marca');
    const listado = new PaginaListado(page, MARCAS);
    await listado.ir();
    await listado.botonNuevo.click();

    const form = new PaginaFormulario(page, MARCAS);
    await expect(form.titulo).toHaveText(textoNuevo(MARCAS));
    await form.completarTexto('Nombre', `  ${nombre}  `);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(MARCAS, 'cread'))).toBeVisible();
    const id = await idDelDetalle(page, MARCAS.slug);

    const detalle = new PaginaDetalle(page, MARCAS);
    await expect(detalle.titulo).toHaveText(nombre); // Los espacios se recortan.
    await expect(detalle.valor('Nombre')).toHaveText(nombre);
    await expect(detalle.valor('Id')).toHaveText(new Intl.NumberFormat('es-AR').format(id));
    expect((await apiAdmin.obtener('Marcas', id)).Nombre).toBe(nombre);

    await detalle.editar.click();
    await expect(form.titulo).toHaveText('Editar marca');
    await expect(form.texto('Nombre')).toHaveValue(nombre);
    const nuevoNombre = unico('Marca editada');
    await form.completarTexto('Nombre', nuevoNombre);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(MARCAS, 'actualizad'))).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/marcas/${id}$`));
    await expect(detalle.titulo).toHaveText(nuevoNombre);

    const dialogo = await detalle.eliminar.click().then(() => page.getByRole('dialog', { name: 'Eliminar marca' }));
    await expect(dialogo).toContainText(`¿Eliminar ${nuevoNombre}? Esta acción no se puede deshacer.`);
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialogo).toBeHidden();

    await detalle.eliminarConfirmando();
    await expect(notificacion(page, textoGuardado(MARCAS, 'eliminad'))).toBeVisible();
    await expect(page).toHaveURL(/\/marcas$/);
    expect((await apiAdmin.obtenerRespuesta('Marcas', id)).status()).toBe(404);
  });

  test('cancelar el alta vuelve al listado sin crear nada', async ({ page, apiAdmin }) => {
    const nombre = unico('Marca cancelada');
    const form = new PaginaFormulario(page, MARCAS);
    await form.irAlta();
    await form.completarTexto('Nombre', nombre);
    await form.cancelar.click();
    await expect(page).toHaveURL(/\/marcas$/);
    expect(await apiAdmin.contar('Marcas', `Nombre eq '${nombre}'`)).toBe(0);
  });

  test('el nombre obligatorio lo valida la interfaz, sin enviar nada', async ({ page }) => {
    const form = new PaginaFormulario(page, MARCAS);
    const escrituras = form.registrarEscrituras();
    await form.irAlta();
    // Desde la API 0.14.0 el contrato marca Nombre como obligatorio (antes lo rechazaba la API al guardar).
    await form.guardar.click();
    await expect(form.errorDe('Nombre')).toHaveText('Campo obligatorio.');
    await form.completarTexto('Nombre', '   ');
    await form.guardar.click();
    await expect(form.errorDe('Nombre')).toHaveText('Campo obligatorio.');
    await expect(page).toHaveURL(/\/marcas\/nueva$/);
    expect(escrituras).toEqual([]);
  });

  test('un error de validación de la API se muestra en "No se pudo guardar"', async ({ page }) => {
    // Las reglas que la interfaz conoce no llegan a la API: se simula una que solo valida la API.
    await page.route('**/simaveh/Marcas', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 400,
            contentType: 'application/json',
            // Como responde la API desde la 0.16.0: una lista de mensajes, tambien en las rutas OData.
            body: JSON.stringify(['Marca rechazada por la API (e2e).']),
          })
        : route.continue(),
    );
    const form = new PaginaFormulario(page, MARCAS);
    await form.irAlta();
    await form.completarTexto('Nombre', unico('Marca rechazada'));
    await form.guardar.click();
    await expect(form.errorGuardar).toContainText('Marca rechazada por la API (e2e).');
    await expect(page).toHaveURL(/\/marcas\/nueva$/);
  });

  test('agregar y quitar elementos de una colección desde el detalle', async ({ page, apiAdmin }) => {
    const categoria = await crearCategoriaMarca(apiAdmin);
    const marca = await crearMarca(apiAdmin);
    const detalle = new PaginaDetalle(page, entidad('CategoriasMarca'));
    await detalle.ir(categoria.Id);
    await detalle.esperarCarga();

    const marcas = detalle.coleccion('Marcas');
    await marcas.paginador.esperarTotal(0);
    await expect(marcas.vacia).toBeVisible();
    await expect(marcas.agregar).toBeDisabled();

    await marcas.agregarElemento(String(marca.Nombre));
    await marcas.paginador.esperarTotal(1);
    await expect(marcas.elemento(String(marca.Nombre))).toHaveAttribute('href', `/marcas/${marca.Id}`);
    expect(await apiAdmin.listar(`CategoriasMarca(${categoria.Id})/Marcas`)).toHaveLength(1);

    // El selector excluye los ya agregados.
    await marcas.buscador.fill(String(marca.Nombre));
    await expect(page.getByRole('listbox').getByText('Sin resultados')).toBeVisible();
    await page.keyboard.press('Escape');

    // Quitar desde el otro lado de la relacion (Marca -> Categorías).
    const detalleMarca = new PaginaDetalle(page, MARCAS);
    await detalleMarca.ir(marca.Id);
    const categorias = detalleMarca.coleccion('Categorías');
    await categorias.paginador.esperarTotal(1);
    await categorias.quitar(String(categoria.Nombre));
    await categorias.paginador.esperarTotal(0);
    await expect(categorias.vacia).toBeVisible();
    expect(await apiAdmin.listar(`Marcas(${marca.Id})/Categorias`)).toHaveLength(0);
  });

  // D-001 (specs/defectos.md), corregido en la API 0.12.1: antes respondia 501.
  test('agregar una categoría desde el detalle de la marca', async ({ page, apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    const categoria = await crearCategoriaMarca(apiAdmin);
    const detalle = new PaginaDetalle(page, MARCAS);
    await detalle.ir(marca.Id);
    await detalle.coleccion('Categorías').agregarElemento(String(categoria.Nombre));
    expect((await apiAdmin.listar(`Marcas(${marca.Id})/Categorias`)).map((c) => c.Id)).toEqual([categoria.Id]);
  });

  test('si la API rechaza agregar a la colección, avisa con una notificación', async ({ page, apiAdmin }) => {
    const categoria = await crearCategoriaMarca(apiAdmin);
    const marca = await crearMarca(apiAdmin);
    await page.route('**/simaveh/CategoriasMarca(*)/Marcas/$ref', (route) =>
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify(['Relación rechazada (e2e).']),
      }),
    );
    const detalle = new PaginaDetalle(page, entidad('CategoriasMarca'));
    await detalle.ir(categoria.Id);
    const marcas = detalle.coleccion('Marcas');
    await elegirEnBuscador(page, marcas.buscador, String(marca.Nombre));
    await marcas.agregar.click();
    const aviso = notificacion(page, 'No se pudo actualizar la relación');
    await expect(aviso).toBeVisible();
    await expect(aviso).toContainText('Relación rechazada (e2e).');
    await marcas.paginador.esperarTotal(0);
  });

  test('la colección se pagina de a 10 y al quitar el último de una página pasa a la anterior', async ({
    page,
    apiAdmin,
  }) => {
    const categoria = await crearCategoriaMarca(apiAdmin);
    // Una categoria con 11 marcas.
    const nombres: string[] = [];
    for (let i = 0; i < 11; i++) {
      const marca = await crearMarca(apiAdmin, unico(`Marca ${String(i).padStart(2, '0')}`));
      nombres.push(String(marca.Nombre));
      await apiAdmin.agregar('CategoriasMarca', categoria.Id, 'Marcas', 'Marcas', marca.Id);
    }
    const detalle = new PaginaDetalle(page, entidad('CategoriasMarca'));
    await detalle.ir(categoria.Id);
    const marcas = detalle.coleccion('Marcas');
    await marcas.paginador.esperarTotal(11);
    await expect(marcas.tarjeta.getByRole('link')).toHaveCount(10);

    await marcas.paginador.boton('Página siguiente').click();
    await expect(marcas.tarjeta.getByRole('link')).toHaveCount(1);
    const ultimo = (await marcas.tarjeta.getByRole('link').innerText()).trim();
    await marcas.quitar(ultimo);
    await marcas.paginador.esperarTotal(10);
    await expect(marcas.tarjeta.getByRole('link')).toHaveCount(10);
  });

  test('si la API rechaza la baja, el error se muestra en el modal', async ({ page, apiAdmin }) => {
    // Una marca referenciada por un grupo de modelo no se puede borrar.
    const marca = await crearMarca(apiAdmin);
    await crearGrupoModelo(apiAdmin, marca.Id);
    const detalle = new PaginaDetalle(page, MARCAS);
    await detalle.ir(marca.Id);
    await detalle.esperarCarga();
    const dialogo = await detalle.eliminarConfirmando();
    await expect(dialogo.getByRole('alert')).toContainText(MENSAJE_REGISTRO_EN_USO);
    await expect(dialogo).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/marcas/${marca.Id}$`));
    expect((await apiAdmin.obtenerRespuesta('Marcas', marca.Id)).status()).toBe(200);
  });

  // D-003 (specs/defectos.md), corregido en la API 0.12.1: antes respondia 500 "Se produjo un error inesperado".
  // Desde la API 0.17.0 el mensaje dice que lo bloquea.
  test('la API rechaza borrar una marca referenciada con 409 y explica el motivo', async ({ apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    await crearGrupoModelo(apiAdmin, marca.Id);
    const respuesta = await apiAdmin.borrarRespuesta('Marcas', marca.Id);
    expect(respuesta.status()).toBe(409);
    expect(await respuesta.json()).toEqual([MENSAJE_REGISTRO_EN_USO]);
  });
});
