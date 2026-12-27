import { expect, test } from '../../../src/fixtures';
import { crearModeloVehiculo, crearPeriodicidad, crearRepuesto } from '../../../src/api/fabricas';
import { isoArgentina } from '../../../src/datos';
import { entidad } from '../../../src/entidades';
import { activar } from '../../../src/paginas/controles';
import { PaginaFormulario } from '../../../src/paginas/formulario';

// Reglas del dominio que dependen de una relacion (API 0.19.0): las controla la API al guardar (tambien al asignar la
// relacion por $ref), y el formulario muestra su mensaje. El contrato no las publica: dependen de relaciones.
const TIPOS_CAMBIO = entidad('TiposCambio');
const PERIODICIDADES = entidad('PeriodicidadesMantenimiento');

test.describe('Reglas del dominio', () => {
  test('tipo de cambio: la misma moneda como origen y destino se rechaza al asignarla', async ({ page, apiAdmin }) => {
    const tipoCambio = await apiAdmin.crear('TiposCambio', {
      CoeficienteCambio: 1.08,
      Fecha: isoArgentina(2026, 3, 1, 12, 0),
    });
    await apiAdmin.asignar('TiposCambio', tipoCambio.Id, 'MonedaOrigen', 'Monedas', 'EUR');
    await apiAdmin.asignar('TiposCambio', tipoCambio.Id, 'MonedaDestino', 'Monedas', 'USD');

    const form = new PaginaFormulario(page, TIPOS_CAMBIO);
    await form.irEdicion(Number(tipoCambio.Id));
    await form.elegirRelacion('Moneda destino', 'Euro', 'EUR');
    await form.guardar.click();
    await expect(form.errorGuardar).toContainText('La moneda de destino tiene que ser distinta de la de origen.');
    const guardado = await apiAdmin.obtener<{ MonedaDestino: { Id: string } }>('TiposCambio', tipoCambio.Id, {
      $expand: 'MonedaDestino',
    });
    expect(guardado.MonedaDestino.Id).toBe('USD');
  });

  test('periodicidad: no hay dos por defecto del mismo repuesto', async ({ page, apiAdmin }) => {
    const repuesto = await crearRepuesto(apiAdmin);
    await crearPeriodicidad(apiAdmin, { Kilometros: 10000, EsDefault: true }, { repuestoId: repuesto.Id });
    const otra = await crearPeriodicidad(apiAdmin, { Kilometros: 20000 }, { repuestoId: repuesto.Id });

    const form = new PaginaFormulario(page, PERIODICIDADES);
    await form.irEdicion(Number(otra.Id));
    await activar(form.interruptor('Por defecto'));
    await form.guardar.click();
    await expect(form.errorGuardar).toContainText('Ya existe una periodicidad por defecto de ese repuesto.');
    expect(await apiAdmin.contar('PeriodicidadesMantenimiento', `Repuesto/Id eq ${repuesto.Id} and EsDefault`)).toBe(1);
  });

  test('periodicidad: la de por defecto no lleva modelo', async ({ page, apiAdmin }) => {
    const repuesto = await crearRepuesto(apiAdmin);
    const modelo = await crearModeloVehiculo(apiAdmin);
    const periodicidad = await crearPeriodicidad(
      apiAdmin,
      { Kilometros: 10000 },
      { repuestoId: repuesto.Id, modeloId: modelo.Id },
    );

    const form = new PaginaFormulario(page, PERIODICIDADES);
    await form.irEdicion(Number(periodicidad.Id));
    await activar(form.interruptor('Por defecto'));
    await form.guardar.click();
    await expect(form.errorGuardar).toContainText(
      'Una periodicidad por defecto vale para todos los modelos: no puede tener modelo.',
    );
  });

  test('periodicidad: una segunda del mismo repuesto y modelo se rechaza al asignar el modelo', async ({
    apiAdmin,
  }) => {
    const repuesto = await crearRepuesto(apiAdmin);
    const modelo = await crearModeloVehiculo(apiAdmin);
    await crearPeriodicidad(apiAdmin, { Kilometros: 10000 }, { repuestoId: repuesto.Id, modeloId: modelo.Id });
    const repetida = await crearPeriodicidad(apiAdmin, { Kilometros: 15000 }, { repuestoId: repuesto.Id });

    await expect(
      apiAdmin.asignar('PeriodicidadesMantenimiento', repetida.Id, 'ModeloVehiculo', 'ModelosVehiculo', modelo.Id),
    ).rejects.toThrow('Ya existe una periodicidad de ese repuesto para ese modelo.');
  });
});
