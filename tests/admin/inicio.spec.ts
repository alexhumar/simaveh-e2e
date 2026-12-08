import { expect, test } from '../../src/fixtures';
import {
  crearAutomovil,
  crearModeloVehiculo,
  crearPeriodicidad,
  crearPieza,
  crearRepuesto,
} from '../../src/api/fabricas';
import { CUENTA_ADMIN } from '../../src/entorno';
import { unico } from '../../src/datos';
import { PaginaInicio } from '../../src/paginas/inicio';
import { paginaConSesion } from '../../src/sesion';

const DESTACADAS = ['Automóviles', 'Mantenimientos', 'Servicios de reparadores', 'Reparadores', 'Repuestos', 'Marcas'];

// specs/02-navegacion-y-layout.md - Inicio.
test.describe('Inicio (Administrador)', () => {
  test('saluda a la cuenta y muestra las 6 tarjetas de totales', async ({ page }) => {
    const inicio = new PaginaInicio(page);
    await inicio.ir();
    await expect(inicio.saludo).toHaveText(`Hola, ${CUENTA_ADMIN.usuario}.`);
    await expect(inicio.proximos).toBeVisible();
    for (const plural of DESTACADAS) {
      await expect(inicio.tarjetaTotal(plural)).toContainText(/\d+/);
    }
  });

  test('el total de cada tarjeta coincide con la API y la tarjeta lleva al listado', async ({ page, apiAdmin }) => {
    const inicio = new PaginaInicio(page);
    await inicio.ir();
    // Localidades no es destacada; Marcas si: se compara con un rango porque otros tests crean marcas en paralelo.
    const antes = await apiAdmin.contar('Marcas');
    const tarjeta = inicio.tarjetaTotal('Marcas');
    await expect(tarjeta).toContainText(/\d/);
    const mostrado = Number((await tarjeta.innerText()).replace(/\D/g, ''));
    const despues = await apiAdmin.contar('Marcas');
    expect(mostrado).toBeGreaterThanOrEqual(antes - 50);
    expect(mostrado).toBeLessThanOrEqual(despues);
    await tarjeta.click();
    await expect(page).toHaveURL(/\/marcas$/);
  });
});

// La tarjeta de proximos mantenimientos se prueba con una cuenta de rol Usuario descartable: solo ve sus vehiculos,
// asi el resultado no depende de lo que creen otros tests en paralelo.
test.describe('Próximos mantenimientos', () => {
  test('sin vehículos: "Todo al día"', async ({ browser, crearCuenta }) => {
    const { sesion } = await crearCuenta();
    const page = await paginaConSesion(browser, sesion);
    const inicio = new PaginaInicio(page);
    await inicio.ir();
    await expect(inicio.proximos).toContainText('Todo al día 👍');
    await page.context().close();
  });

  test('muestra vencidos y próximos con sus links, en orden de urgencia', async ({
    browser,
    crearCuenta,
    apiAdmin,
  }) => {
    const { sesion, api } = await crearCuenta();
    // Modelo con dos repuestos recomendados: uno vence a los 10.000 km y otro a los 15.500 km.
    const modelo = await crearModeloVehiculo(apiAdmin);
    const piezaVencida = await crearPieza(apiAdmin, unico('Filtro'));
    const piezaProxima = await crearPieza(apiAdmin, unico('Correa'));
    const vencido = await crearRepuesto(apiAdmin, { piezaId: piezaVencida.Id });
    const proximo = await crearRepuesto(apiAdmin, { piezaId: piezaProxima.Id });
    for (const [repuesto, km] of [
      [vencido, 10000],
      [proximo, 15500],
    ] as const) {
      await crearPeriodicidad(apiAdmin, { Kilometros: km }, { repuestoId: repuesto.Id, modeloId: modelo.Id });
      await apiAdmin.agregar('ModelosVehiculo', modelo.Id, 'RepuestosRecomendados', 'Repuestos', repuesto.Id);
    }
    // El automovil (de la cuenta) tiene 15.000 km y nunca se le reemplazo nada.
    const auto = await crearAutomovil(api, { Kilometraje: 15000, AnioFabricacion: new Date().getFullYear() });
    await api.asignar('Automoviles', auto.Id, 'ModeloVehiculo', 'ModelosVehiculo', modelo.Id);

    const page = await paginaConSesion(browser, sesion);
    const inicio = new PaginaInicio(page);
    await inicio.ir();
    await expect(inicio.proximos).toContainText('1 vencido · 1 próximo');
    const filas = inicio.filaAviso(String(auto.Patente));
    await expect(filas).toHaveCount(2);

    const filaVencida = filas.nth(0);
    await expect(filaVencida.getByText('Vencido', { exact: true })).toBeVisible();
    await expect(filaVencida).toContainText('Excedido en 5.000 km');
    await expect(filaVencida.getByText('Sin historial')).toBeVisible();
    await expect(filaVencida.getByRole('link', { name: String(piezaVencida.Nombre) })).toHaveAttribute(
      'href',
      `/repuestos/${vencido.Id}`,
    );
    await expect(filaVencida).toContainText(String(vencido.CodigoIdentificador));

    const filaProxima = filas.nth(1);
    await expect(filaProxima.getByText('Próximo', { exact: true })).toBeVisible();
    await expect(filaProxima).toContainText('Faltan 500 km');

    await filaVencida.getByRole('link', { name: `Automóvil ${auto.Patente}` }).click();
    await expect(page).toHaveURL(new RegExp(`/automoviles/${auto.Id}$`));
    await page.context().close();
  });
});
