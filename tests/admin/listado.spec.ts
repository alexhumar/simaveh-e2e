import type { ApiSimaveh } from '../../src/api/cliente';
import { expect, test } from '../../src/fixtures';
import { entidad, textoNuevo } from '../../src/entidades';
import { PaginaListado } from '../../src/paginas/listado';

// specs/05-listado.md. Se usan Localidades y Provincias: catalogos sembrados que ningun test del proyecto "admin"
// modifica (el CRUD guiado por datos, que si los escribe, corre despues), asi los totales y el orden son estables.
const LOCALIDADES = entidad('Localidades');
const PROVINCIAS = entidad('Provincias');

/** Valores de un campo en el orden en que los devuelve la API (la intercalacion la define PostgreSQL). */
const ordenApi = async (api: ApiSimaveh, set: string, campo: string, orden: string, top = 25) =>
  (await api.listar<Record<string, string>>(set, { $orderby: orden, $top: top, $select: campo })).map((r) => r[campo]);

test.describe('Listado', () => {
  test('encabezado, columnas, total y 25 filas por defecto', async ({ page, apiAdmin }) => {
    const listado = new PaginaListado(page, LOCALIDADES);
    await listado.ir();
    await expect(listado.botonNuevo).toHaveText(textoNuevo(LOCALIDADES));
    const encabezados = await listado.tabla.getByRole('columnheader').allInnerTexts();
    expect(encabezados.map((t) => t.trim())).toEqual(['Id', 'Nombre', 'CPA', 'Partido']);
    await expect(listado.filas).toHaveCount(25);
    const total = await apiAdmin.contar('Localidades');
    expect(await listado.totalRegistros()).toBe(total);
    await expect(listado.filasPorPagina).toHaveText('25');
    // Orden inicial: Nombre ascendente.
    await expect(listado.encabezado('Nombre')).toHaveAttribute('aria-sort', 'ascending');
    expect(await listado.columna(1)).toEqual(await ordenApi(apiAdmin, 'Localidades', 'Nombre', 'Nombre'));
    // La relacion simple (Partido) viene expandida en el mismo pedido.
    const partidos = await listado.columna(3);
    expect(partidos.filter((p) => p !== '—').length).toBeGreaterThan(0);
  });

  test('búsqueda sin distinguir mayúsculas, con debounce y sin resultados', async ({ page, apiAdmin }) => {
    const listado = new PaginaListado(page, LOCALIDADES);
    await listado.ir();
    await listado.buscar('villa');
    const minusculas = await listado.totalRegistros();
    expect(minusculas).toBeGreaterThan(0);
    // Busca en los campos de texto y en el texto de la columna de la relación (el nombre del Partido).
    expect(minusculas).toBe(
      await apiAdmin.contar(
        'Localidades',
        "contains(tolower(Nombre),'villa') or contains(tolower(CPA),'villa') or contains(tolower(Partido/Nombre),'villa')",
      ),
    );
    const nombres = await listado.columna(1);
    const partidos = await listado.columna(3);
    nombres.forEach((nombre, i) => expect(`${nombre} ${partidos[i]}`.toLowerCase()).toContain('villa'));
    await expect(page).toHaveURL(/[?&]q=villa/);

    await listado.buscar('VILLA');
    expect(await listado.totalRegistros()).toBe(minusculas);

    await listado.buscar('zzzz-no-existe-zzzz');
    await expect(listado.tabla.getByText('No hay resultados para la búsqueda.')).toBeVisible();
    await expect(listado.filas).toHaveCount(0);
    await listado.paginador.esperarTotal(0);

    await listado.buscar('');
    expect(await listado.totalRegistros()).toBe(await apiAdmin.contar('Localidades'));
  });

  test('la búsqueda escapa las comillas simples', async ({ page }) => {
    const listado = new PaginaListado(page, LOCALIDADES);
    await listado.ir();
    await listado.buscar("O'Higgins");
    await expect(listado.fila("O'Higgins").first()).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('un texto numérico busca también por Id', async ({ page }) => {
    const listado = new PaginaListado(page, PROVINCIAS);
    await listado.ir('?orden=Id');
    await listado.buscar('5');
    await expect(listado.filas.first().getByRole('cell').first()).toHaveText('5');
    // Las demas filas, si las hay, tienen un 5 en el nombre: otros tests crean provincias con nombres unicos, que
    // pueden llevar digitos.
    const ids = await listado.columna(0);
    const nombres = await listado.columna(1);
    expect(ids.filter((id, i) => id !== '5' && !nombres[i].includes('5'))).toEqual([]);
  });

  test('una entidad sin campos de texto propios busca por el texto de sus relaciones', async ({ page, datosBase }) => {
    // Presiones de neumático: solo números propios, pero la columna Neumático muestra su modelo.
    const listado = new PaginaListado(page, entidad('PresionesNeumatico'));
    await listado.ir();
    await expect(listado.busqueda).toHaveAttribute('placeholder', 'Buscar...');
    await listado.buscar('zzzz-no-existe-zzzz');
    await expect(listado.tabla.getByText('No hay resultados para la búsqueda.')).toBeVisible();
    await listado.buscar(`E2E Base Neumatico ${datosBase.sufijo}`);
    await expect(listado.filas).toHaveCount(1);
    await expect(listado.filas.first().getByRole('cell').first()).toHaveText(String(datosBase.presionId));
  });

  test('orden por columna: ascendente, descendente; las relaciones no ordenan', async ({ page, apiAdmin }) => {
    const listado = new PaginaListado(page, PROVINCIAS);
    await listado.ir();
    await expect(listado.encabezado('Nombre')).toHaveAttribute('aria-sort', 'ascending');

    await listado.ordenarPor('Nombre');
    await expect(page).toHaveURL(/[?&]orden=-Nombre/);
    await expect(listado.encabezado('Nombre')).toHaveAttribute('aria-sort', 'descending');
    expect(await listado.columna(1)).toEqual(await ordenApi(apiAdmin, 'Provincias', 'Nombre', 'Nombre desc'));

    await listado.ordenarPor('Id');
    await expect(page).toHaveURL(/[?&]orden=Id/);
    await expect(listado.encabezado('Id')).toHaveAttribute('aria-sort', 'ascending');
    await expect(listado.encabezado('Nombre')).toHaveAttribute('aria-sort', 'none');
    const ids = (await listado.columna(0)).map(Number);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));

    await listado.ordenarPor('Id');
    const idsDesc = (await listado.columna(0)).map(Number);
    expect(idsDesc).toEqual([...idsDesc].sort((a, b) => b - a));

    // "País" es una relacion: sin boton de orden ni orden anunciado (aria-sort ausente o "none").
    await expect(listado.encabezado('País').getByRole('button')).toHaveCount(0);
    await expect(listado.encabezado('País')).not.toHaveAttribute('aria-sort', /^(ascending|descending)$/);
  });

  test('paginación y filas por página; cambiar filas u orden vuelve a la página 1', async ({ page }) => {
    const listado = new PaginaListado(page, LOCALIDADES);
    await listado.ir();
    const primeraPagina = await listado.columna(0);

    await listado.irAPaginaSiguiente();
    await expect(page).toHaveURL(/[?&]pagina=2/);
    await listado.paginador.esperarPagina(2);
    const segunda = await listado.columna(0);
    expect(segunda).not.toEqual(primeraPagina);

    await listado.cambiarFilasPorPagina(10);
    await expect(page).toHaveURL(/[?&]tam=10/);
    await expect(page).not.toHaveURL(/pagina=/);
    await expect(listado.filas).toHaveCount(10);

    await listado.irAPaginaSiguiente();
    await listado.paginador.esperarPagina(2, 10);
    await listado.ordenarPor('CPA');
    await expect(page).not.toHaveURL(/pagina=/);
    await listado.paginador.esperarPagina(1, 10);

    await listado.cambiarFilasPorPagina(25);
    await expect(page).not.toHaveURL(/tam=/);
  });

  // D-004 (specs/defectos.md), corregido en la UI 0.8.0: ofrecia 50 y 100 filas, pero la API devuelve a lo sumo 25.
  test('filas por página: solo 10 y 25, y un tamaño mayor en la URL pasa a 25', async ({ page }) => {
    const listado = new PaginaListado(page, LOCALIDADES);
    await listado.ir();
    await listado.filasPorPagina.press('Enter');
    await expect(page.getByRole('option')).toHaveText(['10', '25']);
    await page.keyboard.press('Escape');

    await page.goto(`/${LOCALIDADES.slug}?tam=50`);
    await expect(listado.filasPorPagina).toHaveText('25');
    await expect(listado.filas).toHaveCount(25);
  });

  test('atrás y adelante del navegador recorren las páginas y el orden', async ({ page }) => {
    const listado = new PaginaListado(page, LOCALIDADES);
    await listado.ir();
    await listado.irAPaginaSiguiente();
    await listado.ordenarPor('Nombre');
    await expect(page).toHaveURL(/orden=-Nombre/);

    await page.goBack();
    await expect(page).toHaveURL(/pagina=2/);
    await expect(page).not.toHaveURL(/orden=/);
    await listado.esperarCarga();
    await listado.paginador.esperarPagina(2);

    await page.goBack();
    await expect(page).toHaveURL(/\/localidades$/);
    await page.goForward();
    await expect(page).toHaveURL(/pagina=2/);
  });

  test('escribir en la búsqueda no agrega una entrada al historial por tecla', async ({ page }) => {
    await page.goto('/provincias');
    const listado = new PaginaListado(page, PROVINCIAS);
    await listado.ir();
    const largo = await page.evaluate(() => history.length);
    await listado.busqueda.pressSequentially('buenos', { delay: 50 });
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => history.length)).toBe(largo);
  });

  test('volver del detalle conserva la búsqueda, la página y el orden', async ({ page }) => {
    const listado = new PaginaListado(page, LOCALIDADES);
    await listado.ir('?q=san&pagina=2&orden=-Nombre');
    await expect(listado.busqueda).toHaveValue('san');
    await listado.paginador.esperarPagina(2);
    const primera = listado.filas.first();
    const nombre = await primera.getByRole('cell').nth(1).innerText();
    await primera.getByRole('link').click();
    await expect(page.getByRole('heading', { level: 2, name: nombre })).toBeVisible();

    await page.getByRole('main').getByRole('link', { name: 'Volver' }).click();
    await expect(page).toHaveURL(/\/localidades\?q=san&pagina=2&orden=-Nombre$/);
    await expect(listado.busqueda).toHaveValue('san');

    // Tambien con "atras" del navegador.
    await listado.filas.first().getByRole('link').click();
    await page.goBack();
    await expect(page).toHaveURL(/\/localidades\?q=san&pagina=2&orden=-Nombre$/);
  });

  test('valores inválidos en la URL se reemplazan por los por defecto', async ({ page }) => {
    const listado = new PaginaListado(page, PROVINCIAS);
    await listado.ir('?tam=7&orden=-Inexistente&pagina=abc');
    await expect(listado.filasPorPagina).toHaveText('25');
    await expect(listado.encabezado('Nombre')).toHaveAttribute('aria-sort', 'ascending');
    await listado.paginador.esperarPagina(1);
    await expect(listado.filas).toHaveCount(25);
  });

  test('una página que ya no existe pasa a la última', async ({ page, apiAdmin }) => {
    const listado = new PaginaListado(page, PROVINCIAS);
    const ultima = Math.ceil((await apiAdmin.contar('Provincias')) / 25);
    await listado.ir('?pagina=999');
    await expect(page).toHaveURL(new RegExp(`pagina=${ultima}$`));
    await listado.paginador.esperarPagina(ultima);
    await expect(listado.filas.first()).toBeVisible();
  });

  test('el link de la primera columna y el click en la fila abren el detalle', async ({ page }) => {
    const listado = new PaginaListado(page, PROVINCIAS);
    await listado.ir();
    const fila = listado.filas.first();
    const id = await fila.getByRole('cell').first().innerText();
    await expect(fila.getByRole('link')).toHaveAttribute('href', `/provincias/${id}`);

    // Click en otra celda (no el link).
    await fila.getByRole('cell').nth(1).click();
    await expect(page).toHaveURL(new RegExp(`/provincias/${id}$`));
  });
});
