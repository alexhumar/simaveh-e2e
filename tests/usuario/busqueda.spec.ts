import { expect, test } from '../../src/fixtures';
import { crearAutomovil, crearServicio } from '../../src/api/fabricas';
import { entidad } from '../../src/entidades';
import { PaginaListado } from '../../src/paginas/listado';

// specs/05-listado.md ("Búsqueda") con la cuenta e2e-usuario: la búsqueda por relaciones respeta la propiedad.
test('busca sus servicios por la patente de su automóvil, y no encuentra los ajenos', async ({
  page,
  apiAdmin,
  apiUsuario,
}) => {
  const propio = await crearAutomovil(apiUsuario);
  const servicio = await crearServicio(apiUsuario, propio.Id);
  // Un automóvil que no es de la cuenta (lo crea el administrador, sin dueño), con un servicio.
  const ajeno = await crearAutomovil(apiAdmin);
  await crearServicio(apiAdmin, ajeno.Id);

  const listado = new PaginaListado(page, entidad('ServiciosReparadores'));
  await listado.ir();
  await listado.buscar(String(propio.Patente));
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(listado.filas).toHaveCount(1);
  await expect(listado.filas.first().getByRole('cell').first()).toHaveText(String(servicio.Id));

  await listado.buscar(String(ajeno.Patente));
  await expect(listado.tabla.getByText('No hay resultados para la búsqueda.')).toBeVisible();
});
