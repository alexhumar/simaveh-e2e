import { expect, test } from '../../../src/fixtures';
import { crearAutomovil, crearServicio } from '../../../src/api/fabricas';
import { CUENTA_USUARIO } from '../../../src/entorno';
import { entero, fechaCorta, hoy, patente } from '../../../src/datos';
import { entidad, textoGuardado } from '../../../src/entidades';
import { activar, idDelDetalle, notificacion } from '../../../src/paginas/controles';
import { PaginaDetalle } from '../../../src/paginas/detalle';
import { PaginaFormulario } from '../../../src/paginas/formulario';

const AUTOS = entidad('Automoviles');
const SERVICIOS = entidad('ServiciosReparadores');
const PERSONA = `${CUENTA_USUARIO.persona.apellido}, ${CUENTA_USUARIO.persona.nombre}`;
const placa = (p: string) => `${p.slice(0, 2)} ${p.slice(2, 5)} ${p.slice(5)}`;

test.describe('Automóviles (Administrador)', () => {
  test('alta con números, textos y relaciones (modelo y dueño), edición y baja', async ({
    page,
    apiAdmin,
    datosBase,
  }) => {
    const nueva = patente();
    const form = new PaginaFormulario(page, AUTOS);
    await form.irAlta();
    // El administrador elige el dueño (para el rol Usuario lo asigna la API).
    await expect(form.combobox('Usuario')).toBeVisible();
    await form.completarTexto('Kilometraje', '12345,5');
    await form.completarTexto('Año fabricación', '2019');
    await form.completarTexto('Patente', nueva);
    // Al salir del campo, el kilometraje toma el separador de miles y el año no.
    await expect(form.texto('Kilometraje')).toHaveValue('12.345,5');
    await expect(form.texto('Año fabricación')).toHaveValue('2019');
    await form.completarTexto('Número chasis', `CH${entero(100000, 999999)}`);
    await form.elegirRelacion('Modelo vehículo', datosBase.modeloNombre);
    await form.elegirRelacion('Usuario', PERSONA, CUENTA_USUARIO.persona.apellido);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(AUTOS, 'cread'))).toBeVisible();

    const detalle = new PaginaDetalle(page, AUTOS);
    // El titulo es la patente con formato de placa.
    await expect(detalle.titulo).toHaveText(placa(nueva));
    await expect(detalle.valor('Kilometraje')).toHaveText('12.345,5');
    await expect(detalle.valor('Año fabricación')).toHaveText('2019');
    await expect(detalle.valor('Código color pintura')).toHaveText('—');
    await expect(detalle.valor('Modelo vehículo')).toHaveText(datosBase.modeloNombre);
    await expect(detalle.valor('Usuario')).toHaveText(PERSONA);
    await expect(detalle.coleccion('Servicios reparadores').vacia).toBeVisible();

    await detalle.editar.click();
    await expect(form.texto('Kilometraje')).toHaveValue('12.345,5');
    await form.completarTexto('Código color pintura', 'NEGRO-01');
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(AUTOS, 'actualizad'))).toBeVisible();
    await expect(detalle.valor('Código color pintura')).toHaveText('NEGRO-01');

    await detalle.eliminarConfirmando();
    await expect(notificacion(page, textoGuardado(AUTOS, 'eliminad'))).toBeVisible();
    await expect(page).toHaveURL(/\/automoviles$/);
    expect(await apiAdmin.contar('Automoviles', `Patente eq '${nueva}'`)).toBe(0);
  });

  test('las reglas del dominio vienen del contrato y se validan antes de enviar', async ({ page }) => {
    const form = new PaginaFormulario(page, AUTOS);
    const escrituras = form.registrarEscrituras();
    await form.irAlta();
    // El error aparece al salir del campo, sin esperar a guardar; los demas, todavia no.
    await form.texto('Kilometraje').focus();
    await expect(form.errorDe('Kilometraje')).toHaveCount(0);
    await form.texto('Kilometraje').blur();
    await expect(form.errorDe('Kilometraje')).toHaveText('Campo obligatorio.');
    await expect(form.errorDe('Año fabricación')).toHaveCount(0);

    await form.guardar.click();
    // Obligatorios del contrato: los numeros y tambien los textos que exige el validador de la API (desde la 0.14.0).
    for (const campo of ['Kilometraje', 'Año fabricación', 'Patente', 'Número chasis'])
      await expect(form.errorDe(campo)).toHaveText('Campo obligatorio.');
    await expect(form.errorDe('Código color pintura')).toHaveCount(0);

    // Año fabricacion > 1890 (exclusiveMinimum del contrato) y kilometraje >= 0.
    await form.completarTexto('Kilometraje', '-1');
    await form.completarTexto('Año fabricación', '1890');
    await form.completarTexto('Patente', '   ');
    await form.guardar.click();
    await expect(form.errorDe('Kilometraje')).toHaveText('Mínimo 0.');
    await expect(form.errorDe('Año fabricación')).toHaveText('Tiene que ser mayor que 1890.');
    await expect(form.errorDe('Patente')).toHaveText('Campo obligatorio.');
    await form.completarTexto('Año fabricación', '1891');
    await expect(form.errorDe('Año fabricación')).toHaveCount(0);

    // Nada llego a la API.
    await expect(form.errorGuardar).toHaveCount(0);
    await expect(page).toHaveURL(/\/automoviles\/nueva$/);
    expect(escrituras).toEqual([]);
  });

  test('un automóvil con servicios no se borra: la API responde 409 y dice qué lo bloquea', async ({ apiAdmin }) => {
    // La relacion es con Vehiculo, el tipo base del automovil (API 0.17.0).
    const auto = await crearAutomovil(apiAdmin);
    await crearServicio(apiAdmin, auto.Id);
    const respuesta = await apiAdmin.borrarRespuesta('Automoviles', auto.Id);
    expect(respuesta.status()).toBe(409);
    expect(await respuesta.json()).toEqual([
      'No se puede borrar porque está relacionado con: servicios de reparadores. Primero hay que quitar o reasignar esas relaciones.',
    ]);
    expect((await apiAdmin.obtenerRespuesta('Automoviles', auto.Id)).status()).toBe(200);
  });
});

test.describe('Servicios de reparadores (Administrador)', () => {
  test('alta con fechas, decimales y relaciones', async ({ page, apiAdmin, datosBase }) => {
    const { anio, mes } = hoy();
    const form = new PaginaFormulario(page, SERVICIOS);
    await form.irAlta();
    // Para el administrador el vehiculo es opcional (puede crear el servicio suelto).
    await expect(form.combobox('Vehículo')).toBeVisible();
    await form.elegirFechaHora('Fecha inicio', { anio, mes, dia: 3, hora: 9, minuto: 15 });
    await form.elegirFechaHora('Fecha fin', { anio, mes, dia: 4, hora: 18, minuto: 30 });
    await form.completarTexto('Monto de mano de obra', '45000,75');
    await form.completarTexto('Kilometraje vehículo', '25000');
    await form.elegirRelacion('Entidad reparadora', datosBase.tallerNombre);
    await form.elegirRelacion('Moneda del monto de mano de obra', 'Peso Argentino', 'ARS');
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(SERVICIOS, 'cread'))).toBeVisible();

    const detalle = new PaginaDetalle(page, SERVICIOS);
    const inicio = fechaCorta(anio, mes, 3, 9, 15);
    await expect(detalle.titulo).toHaveText(inicio);
    await expect(detalle.valor('Fecha inicio')).toHaveText(inicio);
    await expect(detalle.valor('Fecha fin')).toHaveText(fechaCorta(anio, mes, 4, 18, 30));
    await expect(detalle.valor('Monto de mano de obra')).toHaveText('45.000,75');
    await expect(detalle.valor('Kilometraje vehículo')).toHaveText('25.000');
    await expect(detalle.valor('Vehículo')).toHaveText('—');
    await expect(detalle.valor('Entidad reparadora')).toHaveAttribute(
      'href',
      `/entidades-reparadoras/${datosBase.entidadReparadoraId}`,
    );
    await expect(detalle.valor('Moneda del monto de mano de obra')).toHaveAttribute('href', '/monedas/ARS');

    // La fecha se guarda con la hora local (Argentina).
    const id = await idDelDetalle(page, SERVICIOS.slug);
    const guardado = await apiAdmin.obtener<{ FechaInicio: string }>('ServiciosReparadores', id);
    expect(guardado.FechaInicio).toMatch(new RegExp(`^${anio}-${String(mes).padStart(2, '0')}-03T09:15:00`));
  });

  // D-002 (specs/defectos.md), corregido en la API 0.12.1: antes respondia 501.
  test('asignar el vehículo de un servicio desde el formulario', async ({ page, apiAdmin }) => {
    const auto = await crearAutomovil(apiAdmin);
    const servicio = await crearServicio(apiAdmin, (await crearAutomovil(apiAdmin)).Id);
    const form = new PaginaFormulario(page, SERVICIOS);
    await form.irEdicion(servicio.Id);
    await form.elegirRelacion('Vehículo', String(auto.Patente));
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(SERVICIOS, 'actualizad'))).toBeVisible();
    await expect(new PaginaDetalle(page, SERVICIOS).valor('Vehículo')).toHaveText(String(auto.Patente));
  });

  test('al editar el kilometraje de un servicio, sube el del automóvil (nunca baja)', async ({ page, apiAdmin }) => {
    const auto = await crearAutomovil(apiAdmin, { Kilometraje: 10000 });
    const servicio = await crearServicio(apiAdmin, auto.Id, { KilometrajeVehiculo: 12000 });
    const form = new PaginaFormulario(page, SERVICIOS);
    await form.irEdicion(servicio.Id);
    await expect(form.combobox('Vehículo')).toHaveValue(String(auto.Patente));
    await form.completarTexto('Kilometraje vehículo', '25000');
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(SERVICIOS, 'actualizad'))).toBeVisible();
    const detalle = new PaginaDetalle(page, SERVICIOS);
    await detalle.valor('Vehículo').click();
    const detalleAuto = new PaginaDetalle(page, AUTOS);
    await expect(detalleAuto.valor('Kilometraje')).toHaveText('25.000');
    await expect(detalleAuto.coleccion('Servicios reparadores').elemento(fechaCorta(2026, 1, 10, 9, 0))).toBeVisible();

    // Un kilometraje menor no lo baja.
    await form.irEdicion(servicio.Id);
    await form.completarTexto('Kilometraje vehículo', '5000');
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(SERVICIOS, 'actualizad'))).toBeVisible();
    expect((await apiAdmin.obtener<{ Kilometraje: number }>('Automoviles', auto.Id)).Kilometraje).toBe(25000);
  });

  test('una fecha de fin anterior a la de inicio se rechaza antes de enviar (regla entre campos del contrato)', async ({
    page,
    apiAdmin,
  }) => {
    const auto = await crearAutomovil(apiAdmin);
    const { anio, mes } = hoy();
    const form = new PaginaFormulario(page, SERVICIOS);
    const escrituras = form.registrarEscrituras();
    await form.irAlta();
    await form.elegirFechaHora('Fecha inicio', { anio, mes, dia: 10, hora: 10, minuto: 0 });
    await form.elegirFechaHora('Fecha fin', { anio, mes, dia: 9, hora: 10, minuto: 0 });
    await form.completarTexto('Monto de mano de obra', '1');
    // Kilometraje vehiculo > 0 (exclusiveMinimum del contrato).
    await form.completarTexto('Kilometraje vehículo', '0');
    await form.elegirRelacion('Vehículo', String(auto.Patente));
    await form.guardar.click();
    // x-simaveh-comparaciones: la API publica la regla en las dos fechas.
    await expect(form.errorDe('Fecha fin')).toHaveText('No puede ser anterior a «Fecha inicio».');
    await expect(form.errorDe('Fecha inicio')).toHaveText('No puede ser posterior a «Fecha fin».');
    await expect(form.errorDe('Kilometraje vehículo')).toHaveText('Tiene que ser mayor que 0.');
    await expect(page).toHaveURL(/\/servicios-reparadores\/nueva$/);
    expect(escrituras).toEqual([]);

    // Al corregir una de las fechas se van los dos errores.
    await form.elegirFechaHora('Fecha fin', { anio, mes, dia: 10, hora: 10, minuto: 0 });
    await expect(form.errorDe('Fecha fin')).toHaveCount(0);
    await expect(form.errorDe('Fecha inicio')).toHaveCount(0);
    await form.completarTexto('Kilometraje vehículo', '1');
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(SERVICIOS, 'cread'))).toBeVisible();
  });

  test('editar las fechas de un servicio', async ({ page, apiAdmin }) => {
    const auto = await crearAutomovil(apiAdmin);
    const servicio = await crearServicio(apiAdmin, auto.Id);
    const form = new PaginaFormulario(page, SERVICIOS);
    await form.irEdicion(servicio.Id);
    await expect.poll(() => form.valorFechaHora('Fecha inicio')).toBe('2026-01-10T09:00');
    await form.elegirFechaHora('Fecha fin', { anio: 2026, mes: 1, dia: 12, hora: 17, minuto: 45 });
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(SERVICIOS, 'actualizad'))).toBeVisible();
    await expect(new PaginaDetalle(page, SERVICIOS).valor('Fecha fin')).toHaveText(fechaCorta(2026, 1, 12, 17, 45));
  });
});

test.describe('Mantenimientos y teléfonos: tipos abstractos y enums', () => {
  test('mantenimiento con acción (enum), recambio abstracto (Repuesto | Kit) y servicio', async ({
    page,
    apiAdmin,
    datosBase,
  }) => {
    const auto = await crearAutomovil(apiAdmin);
    const servicio = await crearServicio(apiAdmin, auto.Id);
    const MANT = entidad('Mantenimientos');
    const form = new PaginaFormulario(page, MANT);
    await form.irAlta();
    await form.elegirEnum('Acción', 'Reemplazo');
    await form.completarTexto('Monto recambio', '8500');
    await form.elegirRelacionAbstracta('Recambio', 'Repuesto', datosBase.repuestoCodigo);
    await form.elegirRelacion('Servicio reparador', fechaCorta(2026, 1, 10, 9, 0), String(servicio.Id));
    await form.elegirRelacion('Reparador', `${datosBase.reparadorApellido}, Rubén`, datosBase.reparadorApellido);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(MANT, 'cread'))).toBeVisible();

    const id = await idDelDetalle(page, MANT.slug);
    const detalle = new PaginaDetalle(page, MANT);
    await expect(detalle.titulo).toHaveText(`Reemplazo, ${id}`);
    await expect(detalle.valor('Acción')).toHaveText('Reemplazo');
    await expect(detalle.valor('Recambio')).toHaveAttribute('href', `/repuestos/${datosBase.repuestoId}`);
    await expect(detalle.valor('Servicio reparador')).toHaveAttribute('href', `/servicios-reparadores/${servicio.Id}`);

    // Cambiar el recambio por un kit.
    await detalle.editar.click();
    await expect(form.combobox('Acción')).toHaveText('Reemplazo');
    await form.elegirRelacionAbstracta('Recambio', 'Kit de repuestos', datosBase.kitNombre);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(MANT, 'actualizad'))).toBeVisible();
    await expect(detalle.valor('Recambio')).toHaveAttribute('href', `/kits-repuestos/${datosBase.kitId}`);
    // Y aparece en la coleccion del servicio.
    await detalle.valor('Servicio reparador').click();
    await expect(
      new PaginaDetalle(page, SERVICIOS).coleccion('Mantenimientos').elemento(`Reemplazo, ${id}`),
    ).toBeVisible();
  });

  test('teléfono con persona abstracta: reparador y después usuario', async ({ page, datosBase }) => {
    const TEL = entidad('Telefonos');
    const numero = String(entero(1100000000, 1199999999));
    const form = new PaginaFormulario(page, TEL);
    await form.irAlta();
    await form.completarTexto('Número', numero);
    await form.elegirRelacion('Tipo teléfono', 'Móvil', 'móvil');
    await form.elegirRelacionAbstracta(
      'Persona',
      'Reparador',
      `${datosBase.reparadorApellido}, Rubén`,
      datosBase.reparadorApellido,
    );
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(TEL, 'cread'))).toBeVisible();
    const detalle = new PaginaDetalle(page, TEL);
    await expect(detalle.titulo).toHaveText(new Intl.NumberFormat('es-AR').format(Number(numero)));
    await expect(detalle.valor('Persona')).toHaveAttribute('href', `/reparadores/${datosBase.reparadorId}`);

    await detalle.editar.click();
    await form.elegirRelacionAbstracta('Persona', 'Usuario', PERSONA, CUENTA_USUARIO.persona.apellido);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(TEL, 'actualizad'))).toBeVisible();
    await expect(detalle.valor('Persona')).toHaveAttribute('href', `/usuarios/${datosBase.usuarioPersonaId}`);
  });

  test('tipo de cambio: decimal con separadores, fecha y dos relaciones al mismo set', async ({ page }) => {
    const TC = entidad('TiposCambio');
    const form = new PaginaFormulario(page, TC);
    await form.irAlta();
    await form.completarTexto('Coeficiente cambio', '1234,5678');
    await form.elegirFechaHora('Fecha', { anio: 2025, mes: 6, dia: 30, hora: 23, minuto: 59 });
    await form.elegirRelacion('Moneda origen', 'Euro', 'EUR');
    await form.elegirRelacion('Moneda destino', 'Peso Argentino', 'ARS');
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(TC, 'cread'))).toBeVisible();
    const detalle = new PaginaDetalle(page, TC);
    await expect(detalle.valor('Coeficiente cambio')).toHaveText('1.234,5678');
    await expect(detalle.valor('Fecha')).toHaveText(fechaCorta(2025, 6, 30, 23, 59));
    await expect(detalle.valor('Moneda origen')).toHaveText('Euro');
    await expect(detalle.valor('Moneda destino')).toHaveText('Peso Argentino');
  });

  test('periodicidad: interruptor, enteros opcionales y la regla "kilómetros o un plazo"', async ({
    page,
    datosBase,
  }) => {
    const PER = entidad('PeriodicidadesMantenimiento');
    const form = new PaginaFormulario(page, PER);
    const escrituras = form.registrarEscrituras();
    await form.irAlta();
    await expect(form.interruptor('Por defecto')).not.toBeChecked();
    await activar(form.interruptor('Por defecto'));
    await expect(form.interruptor('Por defecto')).toBeChecked();
    // Sin ningun plazo: la regla x-simaveh-al-menos-uno del contrato, en el primero de sus campos.
    await form.guardar.click();
    await expect(form.errorDe('Kilómetros')).toHaveText('Completá al menos uno: Kilómetros, Días, Meses o Años.');
    await expect(form.errorGuardar).toHaveCount(0);

    // Un plazo cargado cumple la regla, pero tiene que ser mayor que 0 (exclusiveMinimum del contrato).
    await form.completarTexto('Meses', '0');
    await form.guardar.click();
    await expect(form.errorDe('Kilómetros')).toHaveCount(0);
    await expect(form.errorDe('Meses')).toHaveText('Tiene que ser mayor que 0.');
    expect(escrituras).toEqual([]);

    await form.completarTexto('Meses', '6');
    await form.completarTexto('Kilómetros', '7500');
    await form.elegirRelacion('Repuesto', datosBase.repuestoCodigo);
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(PER, 'cread'))).toBeVisible();
    const detalle = new PaginaDetalle(page, PER);
    await expect(detalle.titulo).toHaveText('7.500');
    await expect(detalle.valor('Por defecto')).toHaveText('Sí');
    await expect(detalle.valor('Meses')).toHaveText('6');
    await expect(detalle.valor('Días')).toHaveText('—');
  });
});
