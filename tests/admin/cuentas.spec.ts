import { expect, test } from '../../src/fixtures';
import { login } from '../../src/api/cliente';
import { crearUsuarioDominio } from '../../src/api/fabricas';
import { unico } from '../../src/datos';
import { ADMIN_INICIAL, CUENTA_ADMIN, CUENTA_USUARIO, PASSWORD_E2E } from '../../src/entorno';
import { activar, notificacion } from '../../src/paginas/controles';
import { PaginaCuentas } from '../../src/paginas/cuentas';

const nombreCuenta = () => unico('ui').toLowerCase().replace(/ /g, '-');

// specs/08-cuentas.md
test.describe('Administración de cuentas', () => {
  test('el listado muestra usuario, rol, persona vinculada y estado', async ({ page, apiUsuario }) => {
    const cuentas = new PaginaCuentas(page);
    await cuentas.ir();
    await expect(cuentas.titulo).toBeVisible();
    const encabezados = (await cuentas.tabla.getByRole('columnheader').allInnerTexts()).map((t) => t.trim());
    expect(encabezados.slice(0, 5)).toEqual(['Usuario', 'Email', 'Rol', 'Persona vinculada', 'Estado']);

    // La propia se marca con "(vos)".
    await expect(cuentas.fila(CUENTA_ADMIN.usuario)).toContainText('(vos)');
    await expect(cuentas.fila(CUENTA_ADMIN.usuario)).toContainText('Administrador');
    await expect(cuentas.fila(CUENTA_ADMIN.usuario)).toContainText('Activa');

    // La cuenta inicial conserva admin/admin: debe cambiar la contraseña.
    await expect(cuentas.fila(ADMIN_INICIAL.usuario)).toContainText('Debe cambiar contraseña');

    const filaUsuario = cuentas.fila(CUENTA_USUARIO.usuario);
    await expect(filaUsuario).toContainText('Usuario');
    const persona = filaUsuario.getByRole('link');
    await expect(persona).toHaveText(`${CUENTA_USUARIO.persona.apellido}, ${CUENTA_USUARIO.persona.nombre}`);
    await expect(persona).toHaveAttribute('href', `/usuarios/${apiUsuario.cuenta.usuarioId}`);
  });

  test('alta de una cuenta Usuario creando la persona en el mismo paso', async ({ page, apiAdmin }) => {
    const usuario = nombreCuenta();
    const apellido = unico('Titular');
    const cuentas = new PaginaCuentas(page);
    await cuentas.ir();
    await cuentas.nuevaCuenta.click();
    const modal = await cuentas.modal('Nueva cuenta');
    await expect(modal.dialogo.getByRole('combobox', { name: 'Rol' })).toHaveText('Usuario');
    await expect(modal.dialogo).toContainText(
      'Al menos 8 caracteres, con un número y una minúscula. El titular deberá cambiarla.',
    );
    await expect(modal.dialogo).toContainText('La cuenta ve y gestiona solo los datos de esta persona');

    await modal.campo('Usuario').fill(usuario);
    await modal.campo('Email').fill(`${usuario}@ejemplo.com`);
    await modal.campo('Contraseña inicial').fill(PASSWORD_E2E);
    await modal.campo('Repetir contraseña').fill(PASSWORD_E2E);
    await modal.modoPersona('Crear persona nueva');
    await modal.campo('Nombre').fill('Nadia');
    await modal.campo('Apellido').fill(apellido);
    await modal.campo('Documento').fill('33444555');
    await modal.guardar.click();

    await expect(notificacion(page, 'Cuenta creada.')).toBeVisible();
    await expect(modal.dialogo).toBeHidden();
    const fila = cuentas.fila(usuario);
    await expect(fila).toContainText(`${usuario}@ejemplo.com`);
    await expect(fila).toContainText('Debe cambiar contraseña');
    await expect(fila.getByRole('link')).toHaveText(`${apellido}, Nadia`);

    // La cuenta puede iniciar sesion con la contraseña inicial.
    const sesion = await login(usuario, PASSWORD_E2E);
    expect(sesion.cuenta).toMatchObject({ roles: ['Usuario'], debeCambiarPassword: true });
    await apiAdmin.borrarCuenta(sesion.cuenta.id);
  });

  test('alta de una cuenta Usuario vinculada a una persona existente', async ({ page, apiAdmin }) => {
    const persona = await crearUsuarioDominio(apiAdmin);
    const usuario = nombreCuenta();
    const cuentas = new PaginaCuentas(page);
    await cuentas.ir();
    await cuentas.nuevaCuenta.click();
    const modal = await cuentas.modal('Nueva cuenta');
    await modal.campo('Usuario').fill(usuario);
    await modal.campo('Contraseña inicial').fill(PASSWORD_E2E);
    await modal.campo('Repetir contraseña').fill(PASSWORD_E2E);
    await modal.elegirPersona(`${persona.Apellido}, ${persona.Nombre}`, String(persona.Apellido));
    await modal.guardar.click();
    await expect(notificacion(page, 'Cuenta creada.')).toBeVisible();
    await expect(cuentas.fila(usuario).getByRole('link')).toHaveAttribute('href', `/usuarios/${persona.Id}`);
    const creada = (await apiAdmin.cuentas()).find((c) => c.usuario === usuario)!;
    expect(creada.usuarioId).toBe(persona.Id);
    await apiAdmin.borrarCuenta(creada.id);
  });

  test('alta de un Administrador sin persona vinculada', async ({ page, apiAdmin }) => {
    const usuario = nombreCuenta();
    const cuentas = new PaginaCuentas(page);
    await cuentas.ir();
    await cuentas.nuevaCuenta.click();
    const modal = await cuentas.modal('Nueva cuenta');
    await modal.campo('Usuario').fill(usuario);
    await modal.campo('Contraseña inicial').fill(PASSWORD_E2E);
    await modal.campo('Repetir contraseña').fill(PASSWORD_E2E);
    await modal.elegirRol('Administrador');
    await expect(modal.dialogo).toContainText('Opcional para administradores.');
    await expect(modal.dialogo.getByText('Crear persona nueva')).toBeHidden();
    await modal.guardar.click();
    await expect(notificacion(page, 'Cuenta creada.')).toBeVisible();
    const fila = cuentas.fila(usuario);
    await expect(fila).toContainText('Administrador');
    await expect(fila.getByRole('cell').nth(3)).toHaveText('—');
    const creada = (await apiAdmin.cuentas()).find((c) => c.usuario === usuario)!;
    await apiAdmin.borrarCuenta(creada.id);
  });

  test('validaciones del alta en la interfaz y errores de la API en el modal', async ({ page }) => {
    const cuentas = new PaginaCuentas(page);
    await cuentas.ir();
    await cuentas.nuevaCuenta.click();
    const modal = await cuentas.modal('Nueva cuenta');
    await modal.guardar.click();
    await expect(modal.errorDe('Usuario')).toHaveText('Ingresá el usuario.');
    await expect(modal.errorDe('Contraseña inicial')).toHaveText('Ingresá la contraseña.');

    await modal.campo('Usuario').fill(nombreCuenta());
    await modal.campo('Email').fill('no-es-un-email');
    await modal.campo('Contraseña inicial').fill(PASSWORD_E2E);
    await modal.campo('Repetir contraseña').fill('otra-cosa-1');
    await modal.guardar.click();
    await expect(modal.errorDe('Email')).toHaveText('Ingresá un email válido.');
    await expect(modal.errorDe('Repetir contraseña')).toHaveText('Las contraseñas no coinciden.');

    // Rol Usuario sin persona.
    await modal.campo('Email').fill('');
    await modal.campo('Repetir contraseña').fill(PASSWORD_E2E);
    await modal.guardar.click();
    await expect(modal.dialogo).toContainText('Una cuenta con rol Usuario tiene que estar vinculada a una persona.');

    // Persona nueva sin datos.
    await modal.modoPersona('Crear persona nueva');
    await modal.guardar.click();
    await expect(modal.errorDe('Nombre')).toHaveText('Ingresá el nombre.');
    await expect(modal.errorDe('Apellido')).toHaveText('Ingresá el apellido.');
    await expect(modal.errorDe('Documento')).toHaveText('Ingresá el documento.');

    // La politica de contraseñas la valida la API: el error se muestra en el modal.
    await modal.campo('Nombre').fill('Ana');
    await modal.campo('Apellido').fill(unico('Politica'));
    await modal.campo('Documento').fill('11222333');
    await modal.campo('Contraseña inicial').fill('corta');
    await modal.campo('Repetir contraseña').fill('corta');
    await modal.guardar.click();
    await expect(modal.error.filter({ hasText: 'No se pudo guardar' })).toBeVisible();

    // Usuario repetido.
    await modal.campo('Usuario').fill(CUENTA_USUARIO.usuario);
    await modal.campo('Contraseña inicial').fill(PASSWORD_E2E);
    await modal.campo('Repetir contraseña').fill(PASSWORD_E2E);
    await modal.guardar.click();
    await expect(modal.error.filter({ hasText: 'No se pudo guardar' })).toBeVisible();
    await expect(modal.dialogo).toBeVisible();
  });

  test('cada apertura del modal empieza con el formulario limpio', async ({ page }) => {
    const cuentas = new PaginaCuentas(page);
    await cuentas.ir();
    await cuentas.nuevaCuenta.click();
    let modal = await cuentas.modal('Nueva cuenta');
    await modal.campo('Usuario').fill('borrador');
    await modal.dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await expect(modal.dialogo).toBeHidden();
    await cuentas.nuevaCuenta.click();
    modal = await cuentas.modal('Nueva cuenta');
    await expect(modal.campo('Usuario')).toHaveValue('');
  });

  test('editar: email, persona actual y bloqueo (la cuenta bloqueada no puede ingresar)', async ({
    page,
    crearCuenta,
  }) => {
    const { cuenta, api, password } = await crearCuenta();
    const persona = await api.obtener<{ Apellido: string; Nombre: string }>('Usuarios', cuenta.usuarioId!);
    const cuentas = new PaginaCuentas(page);
    await cuentas.ir();
    await (await cuentas.accion(cuenta.usuario, 'Editar')).click();
    const modal = await cuentas.modal(`Editar cuenta ${cuenta.usuario}`);
    // El usuario no se edita; la persona actual aparece con su nombre.
    await expect(modal.campo('Usuario')).toHaveCount(0);
    await expect(modal.dialogo.getByRole('combobox', { name: 'Persona vinculada (Usuario)' })).toHaveValue(
      `${persona.Apellido}, ${persona.Nombre}`,
    );
    await modal.campo('Email').fill(`${cuenta.usuario}@editado.com`);
    await activar(modal.dialogo.getByRole('switch', { name: 'Bloqueada (no puede iniciar sesión)' }));
    await modal.guardar.click();

    await expect(notificacion(page, 'Cuenta actualizada.')).toBeVisible();
    const fila = cuentas.fila(cuenta.usuario);
    await expect(fila).toContainText(`${cuenta.usuario}@editado.com`);
    await expect(fila).toContainText('Bloqueada');
    await expect(login(cuenta.usuario, password)).rejects.toThrow(/401|400/);
  });

  test('restablecer contraseña: valida y marca la cuenta para cambiarla', async ({ page, crearCuenta }) => {
    const { cuenta } = await crearCuenta();
    const cuentas = new PaginaCuentas(page);
    await cuentas.ir();
    await expect(cuentas.fila(cuenta.usuario)).not.toContainText('Debe cambiar contraseña');
    await (await cuentas.accion(cuenta.usuario, 'Restablecer contraseña')).click();
    const modal = await cuentas.modal(`Restablecer contraseña de ${cuenta.usuario}`);
    await modal.campo('Contraseña nueva').fill('restablecida-1');
    await modal.campo('Repetir contraseña').fill('distinta-1');
    await modal.guardar.click();
    await expect(modal.errorDe('Repetir contraseña')).toHaveText('Las contraseñas no coinciden.');
    await modal.campo('Repetir contraseña').fill('restablecida-1');
    await modal.guardar.click();
    await expect(notificacion(page, `Contraseña de ${cuenta.usuario} restablecida.`)).toBeVisible();
    await expect(cuentas.fila(cuenta.usuario)).toContainText('Debe cambiar contraseña');
    expect((await login(cuenta.usuario, 'restablecida-1')).cuenta.debeCambiarPassword).toBe(true);
  });

  test('eliminar una cuenta, con confirmación; la propia no se puede eliminar', async ({ page, crearCuenta }) => {
    const { cuenta } = await crearCuenta();
    const cuentas = new PaginaCuentas(page);
    await cuentas.ir();

    await expect(await cuentas.accion(CUENTA_ADMIN.usuario, 'Eliminar')).toBeDisabled();
    await page.keyboard.press('Escape');

    await (await cuentas.accion(cuenta.usuario, 'Eliminar')).click();
    const modal = await cuentas.modal('Eliminar cuenta');
    await expect(modal.dialogo).toContainText(
      `¿Eliminar la cuenta ${cuenta.usuario}? No podrá volver a iniciar sesión. Los datos del sistema (vehículos, mantenimientos) no se borran.`,
    );
    await modal.guardar.click();
    await expect(notificacion(page, 'Cuenta eliminada.')).toBeVisible();
    await expect(cuentas.fila(cuenta.usuario)).toHaveCount(0);
  });

  test('cambiar el rol de una cuenta a Administrador', async ({ page, crearCuenta }) => {
    const { cuenta } = await crearCuenta();
    const cuentas = new PaginaCuentas(page);
    await cuentas.ir();
    await (await cuentas.accion(cuenta.usuario, 'Editar')).click();
    const modal = await cuentas.modal(`Editar cuenta ${cuenta.usuario}`);
    await modal.elegirRol('Administrador');
    await modal.guardar.click();
    await expect(notificacion(page, 'Cuenta actualizada.')).toBeVisible();
    await expect(cuentas.fila(cuenta.usuario).getByRole('cell').nth(2)).toHaveText('Administrador');
  });
});
