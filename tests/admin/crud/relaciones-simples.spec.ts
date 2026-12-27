import { expect, test } from '../../../src/fixtures';
import { urlEntidad } from '../../../src/api/cliente';
import { crearGrupoModelo, crearMarca } from '../../../src/api/fabricas';
import { unico } from '../../../src/datos';
import { entidad, textoGuardado } from '../../../src/entidades';
import { notificacion } from '../../../src/paginas/controles';
import { PaginaDetalle } from '../../../src/paginas/detalle';
import { PaginaFormulario } from '../../../src/paginas/formulario';

const GRUPOS = entidad('GruposModelo');

const MARCA_INEXISTENTE = "El enlace de 'Marca' apunta a un registro que no existe.";

// Relacion simple (Grupo de modelo -> Marca) con el selector de busqueda remota.
test.describe('Grupos de modelo: relación simple', () => {
  test('alta con la marca elegida en el selector, link al detalle de la marca', async ({ page, apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    const nombre = unico('Grupo');
    const form = new PaginaFormulario(page, GRUPOS);
    await form.irAlta();
    await form.completarTexto('Nombre', nombre);
    // Busca en la API mientras se escribe (busqueda parcial y sin distinguir mayusculas).
    await form.elegirRelacion('Marca', String(marca.Nombre), String(marca.Nombre).slice(4).toLowerCase());
    const escrituras = form.registrarEscrituras();
    // Un solo pedido: la marca va en el cuerpo del alta como enlace (API 0.20.0), sin un $ref aparte.
    const alta = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/simaveh/GruposModelo'));
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(GRUPOS, 'cread'))).toBeVisible();
    expect((await alta).postDataJSON()).toMatchObject({
      Nombre: nombre,
      'Marca@odata.bind': expect.stringMatching(new RegExp(`/simaveh/Marcas\\(${marca.Id}\\)$`)),
    });
    expect(escrituras).toHaveLength(1);

    const detalle = new PaginaDetalle(page, GRUPOS);
    await expect(detalle.titulo).toHaveText(nombre);
    const link = detalle.valor('Marca');
    await expect(link).toHaveAttribute('href', `/marcas/${marca.Id}`);
    await expect(link).toHaveText(String(marca.Nombre));
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/marcas/${marca.Id}$`));
  });

  test('en la edición la relación asignada se reemplaza y no se puede vaciar', async ({ page, apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    const otra = await crearMarca(apiAdmin);
    const grupo = await crearGrupoModelo(apiAdmin, marca.Id);
    const form = new PaginaFormulario(page, GRUPOS);
    await form.irEdicion(grupo.Id);
    await expect(form.combobox('Marca')).toHaveValue(String(marca.Nombre));
    // Sin boton para limpiar: por diseño, las relaciones simples no se vacian (no hay DELETE $ref).
    await expect(form.formulario.getByRole('button', { name: 'Quitar selección' })).toHaveCount(0);

    await form.elegirRelacion('Marca', String(otra.Nombre));
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(GRUPOS, 'actualizad'))).toBeVisible();
    await expect(new PaginaDetalle(page, GRUPOS).valor('Marca')).toHaveText(String(otra.Nombre));
    const guardado = await apiAdmin.obtener<{ Marca: { Id: number } }>('GruposModelo', grupo.Id, { $expand: 'Marca' });
    expect(guardado.Marca.Id).toBe(otra.Id);
  });

  test('en la edición, borrar la relación asignada da error y no se guarda', async ({ page, apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    const grupo = await crearGrupoModelo(apiAdmin, marca.Id);
    const form = new PaginaFormulario(page, GRUPOS);
    await form.irEdicion(grupo.Id);
    // Texto que no corresponde a ninguna opcion: al salir, el campo queda vacio y obligatorio.
    await form.combobox('Marca').fill('zzzz-no-existe-zzzz');
    await expect(page.getByRole('option', { name: 'Sin resultados' })).toBeVisible();
    await form.combobox('Marca').press('Tab');
    await expect(form.combobox('Marca')).toHaveValue('');
    await expect(form.errorDe('Marca')).toHaveText('Campo obligatorio.');
    await form.guardar.click();
    await expect(page).toHaveURL(new RegExp(`/grupos-modelo/${grupo.Id}/editar$`));
    const guardado = await apiAdmin.obtener<{ Marca: { Id: number } }>('GruposModelo', grupo.Id, { $expand: 'Marca' });
    expect(guardado.Marca.Id).toBe(marca.Id);
  });

  test('en el alta la relación elegida se puede borrar antes de guardar', async ({ page, apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    const form = new PaginaFormulario(page, GRUPOS);
    await form.irAlta();
    await form.elegirRelacion('Marca', String(marca.Nombre));
    await form.formulario.getByRole('button', { name: 'Quitar selección' }).click();
    await expect(form.combobox('Marca')).toHaveValue('');
  });

  // Altas y ediciones atomicas (API 0.20.0): si la relacion no se puede asignar, no se guarda nada.
  test('si la marca elegida ya no existe, el alta no crea nada y muestra el error', async ({ page, apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    const nombre = unico('Grupo');
    const form = new PaginaFormulario(page, GRUPOS);
    await form.irAlta();
    await form.completarTexto('Nombre', nombre);
    await form.elegirRelacion('Marca', String(marca.Nombre));
    // Otro la borra mientras tanto.
    await apiAdmin.borrar('Marcas', marca.Id);
    await form.guardar.click();

    await expect(form.errorGuardar).toContainText(MARCA_INEXISTENTE);
    await expect(page).toHaveURL(/\/grupos-modelo\/nueva$/);
    await expect(form.formulario.getByRole('alert').filter({ hasText: 'Relaciones sin asignar' })).toHaveCount(0);
    expect(await apiAdmin.contar('GruposModelo', `Nombre eq '${nombre}'`)).toBe(0);
  });

  test('si la marca elegida ya no existe, la edición no cambia nada', async ({ page, apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    const grupo = await crearGrupoModelo(apiAdmin, marca.Id);
    const otra = await crearMarca(apiAdmin);
    const form = new PaginaFormulario(page, GRUPOS);
    await form.irEdicion(grupo.Id);
    await form.completarTexto('Nombre', unico('Grupo'));
    await form.elegirRelacion('Marca', String(otra.Nombre));
    await apiAdmin.borrar('Marcas', otra.Id);
    await form.guardar.click();

    await expect(form.errorGuardar).toContainText(MARCA_INEXISTENTE);
    await expect(page).toHaveURL(new RegExp(`/grupos-modelo/${grupo.Id}/editar$`));
    // Ni el nombre ni la marca: el cambio es uno solo.
    const guardado = await apiAdmin.obtener<{ Nombre: string; Marca: { Id: number } }>('GruposModelo', grupo.Id, {
      $expand: 'Marca',
    });
    expect(guardado.Nombre).toBe(grupo.Nombre);
    expect(guardado.Marca.Id).toBe(marca.Id);
  });

  test('la API rechaza un enlace a otro tipo de entidad y no crea nada', async ({ apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    const nombre = unico('Grupo');

    const respuesta = await apiAdmin.crearRespuesta('GruposModelo', {
      Nombre: nombre,
      'Marca@odata.bind': urlEntidad('Paises', marca.Id),
    });

    expect(respuesta.status()).toBe(400);
    expect(await respuesta.json()).toEqual([
      "El enlace de 'Marca' no es válido: tiene que ser la URL de una entidad del tipo de la relación (ej. .../Marcas(5)).",
    ]);
    expect(await apiAdmin.contar('GruposModelo', `Nombre eq '${nombre}'`)).toBe(0);
  });
});
