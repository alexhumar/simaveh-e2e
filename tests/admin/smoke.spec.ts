import { expect, test } from '../../src/fixtures';
import { ENTIDADES, textoNuevo } from '../../src/entidades';
import { PaginaDetalle } from '../../src/paginas/detalle';
import { PaginaListado } from '../../src/paginas/listado';

/**
 * Recorrido de las 33 entidades como Administrador: listado, busqueda, detalle (datos y colecciones), edicion y
 * alta (abrir y cancelar). Cada entidad tiene al menos un registro: catalogos sembrados o el dataset base del setup.
 * Los catalogos de solo lectura (API 0.19.0) no ofrecen alta, edicion ni baja, y por URL muestran "Sin acceso".
 */
for (const e of ENTIDADES) {
  test(`${e.plural}: listado, búsqueda, detalle, edición y alta`, async ({ page }) => {
    const listado = new PaginaListado(page, e);
    await listado.ir();
    await expect(page.getByRole('alert')).toHaveCount(0);
    if (e.soloLectura) await expect(listado.botonNuevo).toHaveCount(0);
    else await expect(listado.botonNuevo).toHaveText(textoNuevo(e));
    await expect(listado.filas.first()).toBeVisible();
    expect(await listado.totalRegistros()).toBeGreaterThan(0);

    // Buscar por el valor de la primera columna (Id, o la clave de texto) encuentra ese registro.
    const primera = listado.filas.first();
    const clave = (await primera.getByRole('cell').first().innerText()).trim();
    const busqueda = e.claveTexto ? clave : clave.replace(/\./g, '');
    await listado.buscar(busqueda);
    await expect(
      listado.fila(new RegExp(`^\\s*${clave.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)).first(),
    ).toBeVisible();

    // Detalle.
    await listado.filas.first().getByRole('link').click();
    await expect(page).toHaveURL(new RegExp(`/${e.slug}/${encodeURIComponent(busqueda)}$`));
    const detalle = new PaginaDetalle(page, e);
    await detalle.esperarCarga();
    await expect(page.getByRole('main').getByText(e.plural, { exact: true }).first()).toBeVisible();
    await expect(detalle.titulo).not.toBeEmpty();
    // Ninguna tarjeta (datos o colecciones) muestra error de carga.
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);

    if (e.soloLectura) {
      await expect(detalle.editar).toHaveCount(0);
      await expect(detalle.eliminar).toHaveCount(0);
      for (const ruta of [`/${e.slug}/nueva`, `/${e.slug}/${encodeURIComponent(busqueda)}/editar`]) {
        await page.goto(ruta);
        await expect(page.getByRole('heading', { level: 2, name: 'Sin acceso' })).toBeVisible();
      }
      return;
    }
    await expect(detalle.editar).toBeVisible();
    await expect(detalle.eliminar).toBeVisible();

    // Edicion: abre con los datos y "Cancelar" vuelve al detalle.
    await detalle.editar.click();
    await expect(page.getByRole('heading', { level: 2, name: `Editar ${e.singular.toLowerCase()}` })).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: 'Cancelar' }).click();
    await expect(page).toHaveURL(new RegExp(`/${e.slug}/${encodeURIComponent(busqueda)}$`));

    // Volver al listado, abrir el alta y cancelar.
    await detalle.volver.click();
    await expect(listado.titulo).toBeVisible();
    await listado.botonNuevo.click();
    await expect(page).toHaveURL(new RegExp(`/${e.slug}/nueva$`));
    await expect(page.getByRole('heading', { level: 2, name: textoNuevo(e) })).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: 'Cancelar' }).click();
    await expect(page).toHaveURL(new RegExp(`/${e.slug}(\\?.*)?$`));
  });
}
