import { expect, test } from '../../src/fixtures';
import { CUENTA_USUARIO } from '../../src/entorno';
import { MIS_DATOS, entidad } from '../../src/entidades';
import { PaginaDetalle } from '../../src/paginas/detalle';
import { PaginaInicio } from '../../src/paginas/inicio';
import { Layout } from '../../src/paginas/layout';
import { PaginaListado } from '../../src/paginas/listado';

// specs/02 (menu del rol Usuario) y specs/04-permisos-en-la-ui.md
test.describe('Rol Usuario: menú y permisos', () => {
  test('el menú muestra Inicio, "Mis datos" en orden alfabético y "Mi perfil"', async ({ page, apiUsuario }) => {
    await page.goto('/');
    const layout = new Layout(page);
    await expect(layout.menu.getByRole('link')).toHaveText(['Inicio', ...MIS_DATOS, 'Mi perfil']);
    await expect(layout.menu.getByText('Mis datos', { exact: true })).toBeVisible();
    await expect(layout.menu.getByText('Administración')).toHaveCount(0);
    await expect(layout.menu.getByText('Geografía')).toHaveCount(0);

    await layout.linkMenu('Mi perfil').click();
    await expect(page).toHaveURL(new RegExp(`/usuarios/${apiUsuario.cuenta.usuarioId}$`));
    const perfil = new PaginaDetalle(page, entidad('Usuarios'));
    await expect(perfil.titulo).toHaveText(`${CUENTA_USUARIO.persona.apellido}, ${CUENTA_USUARIO.persona.nombre}`);
    // Puede modificar su Usuario, pero no borrarlo.
    await expect(perfil.editar).toBeVisible();
    await expect(perfil.eliminar).toHaveCount(0);

    const menu = await layout.abrirMenuCuenta();
    await expect(menu.getByText(`${CUENTA_USUARIO.usuario} · Usuario`)).toBeVisible();
  });

  test('cada link de "Mis datos" abre su listado con el botón de alta', async ({ page }) => {
    await page.goto('/');
    const layout = new Layout(page);
    for (const plural of MIS_DATOS) {
      await layout.linkMenu(plural).click();
      const e = [
        entidad('Automoviles'),
        entidad('Mantenimientos'),
        entidad('ServiciosReparadores'),
        entidad('Telefonos'),
      ].find((x) => x.plural === plural)!;
      const listado = new PaginaListado(page, e);
      await listado.esperarCarga();
      await expect(listado.botonNuevo).toBeVisible();
    }
  });

  test('el inicio muestra solo las tarjetas de lo que gestiona y los próximos mantenimientos', async ({ page }) => {
    const inicio = new PaginaInicio(page);
    await inicio.ir();
    await expect(inicio.saludo).toHaveText(`Hola, ${CUENTA_USUARIO.usuario}.`);
    await expect(inicio.proximos).toBeVisible();
    for (const plural of ['Automóviles', 'Mantenimientos', 'Servicios de reparadores']) {
      await expect(inicio.tarjetaTotal(plural)).toBeVisible();
    }
    for (const plural of ['Reparadores', 'Repuestos', 'Marcas']) {
      await expect(inicio.tarjetaTotal(plural)).toHaveCount(0);
    }
  });

  test('los catálogos se consultan en lectura: sin Nuevo, Editar ni Eliminar', async ({ page, datosBase }) => {
    const marcas = new PaginaListado(page, entidad('Marcas'));
    await marcas.ir();
    await expect(marcas.filas.first()).toBeVisible();
    await expect(marcas.botonNuevo).toHaveCount(0);

    const detalle = new PaginaDetalle(page, entidad('Marcas'));
    await detalle.ir(datosBase.marcaId);
    await detalle.esperarCarga();
    await expect(detalle.editar).toHaveCount(0);
    await expect(detalle.eliminar).toHaveCount(0);
    // Las colecciones no ofrecen agregar ni quitar.
    const categorias = detalle.coleccion('Categorías');
    await expect(categorias.tarjeta).toBeVisible();
    await expect(categorias.agregar).toHaveCount(0);
    await expect(categorias.tarjeta.getByRole('button', { name: /^Quitar/ })).toHaveCount(0);
  });

  for (const ruta of ['/marcas/nueva', '/marcas/1/editar', '/administracion/cuentas', '/usuarios/nueva']) {
    test(`${ruta} por URL muestra "Sin acceso"`, async ({ page }) => {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 2, name: 'Sin acceso' })).toBeVisible();
      await expect(page.getByText('Tu cuenta no tiene permiso para realizar esta acción.')).toBeVisible();
    });
  }

  test('desde sus datos llega a los catálogos por los links de las relaciones', async ({ page, datosBase }) => {
    const detalle = new PaginaDetalle(page, entidad('Automoviles'));
    await detalle.ir(datosBase.automovilId);
    await detalle.esperarCarga();
    await detalle.valor('Modelo vehículo').click();
    const modelo = new PaginaDetalle(page, entidad('ModelosVehiculo'));
    await expect(modelo.titulo).toHaveText(datosBase.modeloNombre);
    await expect(modelo.editar).toHaveCount(0);
  });
});
