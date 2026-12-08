import { expect, test } from '../../src/fixtures';
import { crearAutomovil, crearServicio } from '../../src/api/fabricas';
import { CUENTA_USUARIO } from '../../src/entorno';
import { entero, fechaCorta, hoy, patente } from '../../src/datos';
import { entidad, textoGuardado } from '../../src/entidades';
import { idDelDetalle, notificacion } from '../../src/paginas/controles';
import { PaginaDetalle } from '../../src/paginas/detalle';
import { PaginaFormulario } from '../../src/paginas/formulario';
import { PaginaListado } from '../../src/paginas/listado';
import { paginaConSesion } from '../../src/sesion';

const AUTOS = entidad('Automoviles');
const SERVICIOS = entidad('ServiciosReparadores');
const MANT = entidad('Mantenimientos');
const TEL = entidad('Telefonos');
const PERSONA = `${CUENTA_USUARIO.persona.apellido}, ${CUENTA_USUARIO.persona.nombre}`;

// specs/04 (propiedad) y specs/07 (alta desde el padre), con la cuenta e2e-usuario.
test.describe('Rol Usuario: sus datos', () => {
  test('crea un automóvil sin elegir dueño: la API lo deja a su nombre', async ({ page, apiUsuario }) => {
    const nueva = patente();
    const form = new PaginaFormulario(page, AUTOS);
    await form.irAlta();
    await expect(form.combobox('Usuario')).toHaveCount(0);
    await form.completarTexto('Kilometraje', '5000');
    await form.completarTexto('Año fabricación', '2021');
    await form.completarTexto('Patente', nueva);
    await form.completarTexto('Número chasis', `CH${entero(100000, 999999)}`);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(AUTOS, 'cread'))).toBeVisible();
    const id = await idDelDetalle(page, AUTOS.slug);

    const detalle = new PaginaDetalle(page, AUTOS);
    await expect(detalle.valor('Usuario')).toHaveText(PERSONA);
    await expect(detalle.valor('Usuario')).toHaveAttribute('href', `/usuarios/${apiUsuario.cuenta.usuarioId}`);

    // Lo puede editar y borrar.
    await detalle.editar.click();
    await form.completarTexto('Kilometraje', '6000');
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(AUTOS, 'actualizad'))).toBeVisible();
    await expect(detalle.valor('Kilometraje')).toHaveText('6.000');
    await detalle.eliminarConfirmando();
    await expect(notificacion(page, textoGuardado(AUTOS, 'eliminad'))).toBeVisible();
    expect((await apiUsuario.obtenerRespuesta('Automoviles', id)).status()).toBe(404);
  });

  test('crea un servicio desde su automóvil: el vehículo es obligatorio y solo ofrece Automóviles', async ({
    page,
    apiUsuario,
  }) => {
    const auto = await crearAutomovil(apiUsuario, { Kilometraje: 30000 });
    const { anio, mes } = hoy();
    const form = new PaginaFormulario(page, SERVICIOS);
    await form.irAlta();
    await form.elegirFechaHora('Fecha inicio', { anio, mes, dia: 1, hora: 8, minuto: 0 });
    await form.elegirFechaHora('Fecha fin', { anio, mes, dia: 2, hora: 12, minuto: 0 });
    await form.completarTexto('Monto de mano de obra', '20000');
    await form.completarTexto('Kilometraje vehículo', '31500');
    await form.guardar.click();
    await expect(form.errorDe('Vehículo')).toHaveText('Campo obligatorio.');

    await form.elegirRelacion('Vehículo', String(auto.Patente));
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(SERVICIOS, 'cread'))).toBeVisible();
    const id = await idDelDetalle(page, SERVICIOS.slug);
    const detalle = new PaginaDetalle(page, SERVICIOS);
    await expect(detalle.valor('Vehículo')).toHaveText(String(auto.Patente));
    await expect(detalle.valor('Fecha inicio')).toHaveText(fechaCorta(anio, mes, 1, 8, 0));
    // Nacio vinculado y subio el kilometraje del automovil.
    expect((await apiUsuario.obtener<{ Kilometraje: number }>('Automoviles', auto.Id)).Kilometraje).toBe(31500);
    expect((await apiUsuario.listar(`Automoviles(${auto.Id})/ServiciosReparadores`)).map((s) => s.Id)).toContain(id);
  });

  test('crea un mantenimiento desde su servicio', async ({ page, apiUsuario, datosBase }) => {
    const auto = await crearAutomovil(apiUsuario);
    const servicio = await crearServicio(apiUsuario, auto.Id);
    const form = new PaginaFormulario(page, MANT);
    await form.irAlta();
    await form.elegirEnum('Acción', 'Reparación');
    await form.completarTexto('Monto recambio', '1200');
    await form.guardar.click();
    await expect(form.errorDe('Servicio reparador')).toHaveText('Campo obligatorio.');
    await form.elegirRelacion('Servicio reparador', fechaCorta(2026, 1, 10, 9, 0), String(servicio.Id));
    // Los catalogos se eligen en lectura: el recambio (Repuesto) es del administrador.
    await form.elegirRelacionAbstracta('Recambio', 'Repuesto', datosBase.repuestoCodigo);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(MANT, 'cread'))).toBeVisible();
    const id = await idDelDetalle(page, MANT.slug);
    const detalle = new PaginaDetalle(page, MANT);
    await expect(detalle.titulo).toHaveText(`Reparación, ${id}`);
    await expect(detalle.valor('Servicio reparador')).toHaveAttribute('href', `/servicios-reparadores/${servicio.Id}`);
    await expect(detalle.valor('Recambio')).toHaveAttribute('href', `/repuestos/${datosBase.repuestoId}`);
  });

  test('crea un teléfono desde su Usuario: la persona solo ofrece Usuarios (él mismo)', async ({
    page,
    apiUsuario,
  }) => {
    const numero = String(entero(1100000000, 1199999999));
    const form = new PaginaFormulario(page, TEL);
    await form.irAlta();
    // Sin selector de tipo (Reparador | Usuario): solo Usuarios.
    await expect(form.formulario.getByRole('radiogroup')).toHaveCount(0);
    await form.completarTexto('Número', numero);
    const persona = form.combobox('Persona');
    await persona.click();
    await expect(page.getByRole('option')).toHaveText([PERSONA]);
    await page.keyboard.press('Escape');
    await form.elegirRelacion('Persona', PERSONA, CUENTA_USUARIO.persona.apellido);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(TEL, 'cread'))).toBeVisible();
    const detalle = new PaginaDetalle(page, TEL);
    await expect(detalle.valor('Persona')).toHaveAttribute('href', `/usuarios/${apiUsuario.cuenta.usuarioId}`);

    // Queda en la colección de su perfil (que puede tener más de una página).
    const id = await idDelDetalle(page, TEL.slug);
    const suyos = await apiUsuario.listar(`Usuarios(${apiUsuario.cuenta.usuarioId})/Telefonos`, {
      $filter: `Id eq ${id}`,
    });
    expect(suyos).toHaveLength(1);
    await detalle.valor('Persona').click();
    await expect(new PaginaDetalle(page, entidad('Usuarios')).coleccion('Teléfonos').tarjeta).toBeVisible();
  });

  test('lo de otro usuario no aparece en sus listas y su detalle no se puede abrir', async ({ page, crearCuenta }) => {
    const otro = await crearCuenta();
    const ajeno = await crearAutomovil(otro.api);

    const listado = new PaginaListado(page, AUTOS);
    await listado.ir();
    await listado.buscar(String(ajeno.Patente));
    await expect(listado.tabla.getByText('No hay resultados para la búsqueda.')).toBeVisible();

    const detalle = new PaginaDetalle(page, AUTOS);
    await detalle.ir(ajeno.Id);
    await expect(detalle.error).toBeVisible();
    await expect(detalle.editar).toHaveCount(0);
  });

  test('una cuenta nueva sin datos ve listados vacíos con el botón de alta', async ({ browser, crearCuenta }) => {
    const { sesion } = await crearCuenta();
    const page = await paginaConSesion(browser, sesion);
    const listado = new PaginaListado(page, MANT);
    await listado.ir();
    await expect(listado.tabla.getByText('Todavía no hay registros.')).toBeVisible();
    await expect(listado.tabla.getByRole('link', { name: 'Nuevo mantenimiento' })).toBeVisible();
    await expect(listado.total).toHaveText('0 mantenimientos');
    await page.context().close();
  });

  test('edita y borra un servicio propio', async ({ page, apiUsuario }) => {
    const auto = await crearAutomovil(apiUsuario);
    const servicio = await crearServicio(apiUsuario, auto.Id, { MontoManoObra: 1000 });
    const form = new PaginaFormulario(page, SERVICIOS);
    await form.irEdicion(servicio.Id);
    await form.completarTexto('Monto de mano de obra', '2500,5');
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(SERVICIOS, 'actualizad'))).toBeVisible();
    const detalle = new PaginaDetalle(page, SERVICIOS);
    await expect(detalle.valor('Monto de mano de obra')).toHaveText('2.500,5');
    await detalle.eliminarConfirmando();
    await expect(notificacion(page, textoGuardado(SERVICIOS, 'eliminad'))).toBeVisible();
    await expect(page).toHaveURL(/\/servicios-reparadores$/);
  });
});
