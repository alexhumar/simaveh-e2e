import { expect, test } from '../../src/fixtures';
import {
  crearAutomovil,
  crearGrupoModelo,
  crearKit,
  crearMantenimiento,
  crearMarca,
  crearRepuesto,
  crearServicio,
} from '../../src/api/fabricas';
import { entero, isoArgentina } from '../../src/datos';
import { entidad } from '../../src/entidades';
import { PaginaListado } from '../../src/paginas/listado';

// specs/05-listado.md, "Búsqueda": texto de las columnas de relaciones, enteros y fechas (UI 0.10.0).
// Cada caso crea datos con valores unicos, asi el resultado esperado no depende de otros tests ni de corridas
// anteriores (E2E_REUSAR_ENTORNO).

/** Busca y verifica que la API resolvio el filtro: sin alerta de error. */
async function buscar(listado: PaginaListado, texto: string) {
  await listado.buscar(texto);
  await expect(listado.page.getByRole('alert')).toHaveCount(0);
}

/** Fila cuyo Id (primera columna) es el indicado. */
const filaConId = (listado: PaginaListado, id: unknown) =>
  listado.filas.filter({ has: listado.page.getByRole('cell').first().getByText(String(id), { exact: true }) });

test.describe('Búsqueda del listado', () => {
  test('por el texto de una relación: grupos de modelo por el nombre de su marca', async ({ page, apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    const grupo = await crearGrupoModelo(apiAdmin, marca.Id);
    const listado = new PaginaListado(page, entidad('GruposModelo'));
    await listado.ir();
    await buscar(listado, String(marca.Nombre).toUpperCase());
    await expect(listado.filas).toHaveCount(1);
    await expect(filaConId(listado, grupo.Id)).toHaveCount(1);
  });

  test('por una relación a un tipo abstracto: servicios por la patente de su automóvil', async ({ page, apiAdmin }) => {
    const auto = await crearAutomovil(apiAdmin);
    const servicio = await crearServicio(apiAdmin, auto.Id);
    const listado = new PaginaListado(page, entidad('ServiciosReparadores'));
    await listado.ir();
    await buscar(listado, String(auto.Patente).toLowerCase());
    await expect(listado.filas).toHaveCount(1);
    await expect(filaConId(listado, servicio.Id)).toHaveCount(1);
  });

  test('mantenimientos por el código del repuesto o el nombre del kit', async ({ page, apiAdmin }) => {
    const auto = await crearAutomovil(apiAdmin);
    const servicio = await crearServicio(apiAdmin, auto.Id);
    const repuesto = await crearRepuesto(apiAdmin);
    const kit = await crearKit(apiAdmin);
    const conRepuesto = await crearMantenimiento(apiAdmin, servicio.Id, {}, { set: 'Repuestos', id: repuesto.Id });
    const conKit = await crearMantenimiento(apiAdmin, servicio.Id, {}, { set: 'KitsRepuestos', id: kit.Id });
    const listado = new PaginaListado(page, entidad('Mantenimientos'));
    await listado.ir();
    await expect(listado.busqueda).toHaveAttribute('placeholder', 'Buscar...');

    await buscar(listado, String(repuesto.CodigoIdentificador));
    await expect(listado.filas).toHaveCount(1);
    await expect(filaConId(listado, conRepuesto.Id)).toHaveCount(1);

    await buscar(listado, String(kit.Nombre));
    await expect(listado.filas).toHaveCount(1);
    await expect(filaConId(listado, conKit.Id)).toHaveCount(1);
  });

  test('un entero busca igualdad en los números, con o sin puntos de miles', async ({ page, apiAdmin }) => {
    // Kilometraje (decimal en el contrato) con un valor que no tiene otro automóvil.
    const kilometraje = entero(100_000_000, 999_999_999);
    const auto = await crearAutomovil(apiAdmin, { Kilometraje: kilometraje });
    const listado = new PaginaListado(page, entidad('Automoviles'));
    await listado.ir();

    await buscar(listado, String(kilometraje));
    await expect(listado.filas).toHaveCount(1);
    await expect(filaConId(listado, auto.Id)).toHaveCount(1);

    await buscar(listado, new Intl.NumberFormat('es-AR').format(kilometraje));
    await expect(listado.filas).toHaveCount(1);
    await expect(filaConId(listado, auto.Id)).toHaveCount(1);
  });

  test('una fecha dd/mm/aaaa busca ese día, en la hora local', async ({ page, apiAdmin }) => {
    // Un año que no usa ningún otro dato, y un servicio del día siguiente que no tiene que aparecer.
    const anio = entero(2200, 2900);
    const auto = await crearAutomovil(apiAdmin);
    const delDia = await crearServicio(apiAdmin, auto.Id, {
      FechaInicio: isoArgentina(anio, 3, 15, 23, 30),
      FechaFin: isoArgentina(anio, 3, 15, 23, 45),
    });
    await crearServicio(apiAdmin, auto.Id, {
      FechaInicio: isoArgentina(anio, 3, 16, 0, 15),
      FechaFin: isoArgentina(anio, 3, 16, 9, 0),
    });
    const listado = new PaginaListado(page, entidad('ServiciosReparadores'));
    await listado.ir();

    await buscar(listado, `15/03/${anio}`);
    await expect(listado.filas).toHaveCount(1);
    await expect(filaConId(listado, delDia.Id)).toHaveCount(1);

    // Una fecha inválida solo se busca como texto: no hay resultados.
    await buscar(listado, `31/02/${anio}`);
    await expect(listado.tabla.getByText('No hay resultados para la búsqueda.')).toBeVisible();
  });
});
