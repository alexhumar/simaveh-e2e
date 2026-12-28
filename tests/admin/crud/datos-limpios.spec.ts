import { expect, test } from '../../../src/fixtures';
import { crearAutomovil, crearMarca } from '../../../src/api/fabricas';
import { chasis, patente, unico } from '../../../src/datos';
import { entidad, textoGuardado } from '../../../src/entidades';
import { notificacion } from '../../../src/paginas/controles';
import { PaginaDetalle } from '../../../src/paginas/detalle';
import { PaginaFormulario } from '../../../src/paginas/formulario';

// Datos limpios (API 0.18.0, UI 0.13.0): textos recortados, formatos del contrato, mayusculas y datos que no se repiten.
const AUTOS = entidad('Automoviles');
const LOCALIDADES = entidad('Localidades');
const MARCAS = entidad('Marcas');
// Mensajes de los validadores de la API, publicados en el contrato (x-simaveh-mensaje-patron).
const MENSAJE_PATENTE = 'La patente tiene que tener el formato AAA123, AA123BB o ABC1234.';
const MENSAJE_CPA = 'El código postal tiene que ser un CPA (A1234ABC) o tener 4 o 5 dígitos.';

test.describe('Datos limpios', () => {
  test('el formato lo valida la interfaz con el mensaje de la API, sin enviar nada', async ({ page }) => {
    const form = new PaginaFormulario(page, AUTOS);
    const escrituras = form.registrarEscrituras();
    await form.irAlta();
    await form.completarTexto('Patente', 'AB 12');
    await form.guardar.click();
    await expect(form.errorDe('Patente')).toHaveText(MENSAJE_PATENTE);
    // En minusculas es valida: la API la guarda en mayusculas (x-simaveh-mayusculas).
    await form.completarTexto('Patente', 'ab123cd');
    await expect(form.errorDe('Patente')).toHaveCount(0);

    const localidad = new PaginaFormulario(page, LOCALIDADES);
    await localidad.irAlta();
    await localidad.completarTexto('Nombre', unico('Localidad'));
    await localidad.completarTexto('CPA', '187');
    await localidad.guardar.click();
    await expect(localidad.errorDe('CPA')).toHaveText(MENSAJE_CPA);
    expect(escrituras).toEqual([]);
  });

  test('una patente en minúsculas y con espacios se guarda limpia', async ({ page, apiAdmin }) => {
    const nueva = patente();
    const form = new PaginaFormulario(page, AUTOS);
    await form.irAlta();
    await form.completarTexto('Kilometraje', '0');
    await form.completarTexto('Año fabricación', '2020');
    await form.completarTexto('Patente', `  ${nueva.toLowerCase()} `);
    await form.completarTexto('Número chasis', chasis());
    await form.guardar.click();
    await expect(notificacion(page, textoGuardado(AUTOS, 'cread'))).toBeVisible();
    await expect(new PaginaDetalle(page, AUTOS).titulo).toHaveText(
      `${nueva.slice(0, 2)} ${nueva.slice(2, 5)} ${nueva.slice(5)}`,
    );
    expect(await apiAdmin.contar('Automoviles', `Patente eq '${nueva}'`)).toBe(1);
  });

  test('un nombre repetido lo rechaza la API y el mensaje se ve al guardar', async ({ page, apiAdmin }) => {
    const marca = await crearMarca(apiAdmin);
    const repetido = String(marca.Nombre).toLowerCase();
    const form = new PaginaFormulario(page, MARCAS);
    await form.irAlta();
    await form.completarTexto('Nombre', `  ${repetido} `);
    await form.guardar.click();
    await expect(form.errorGuardar).toContainText(`Ya existe una marca con el nombre '${repetido}'.`);
    await expect(page).toHaveURL(/\/marcas\/nueva$/);
    expect(await apiAdmin.contar('Marcas', `tolower(Nombre) eq '${repetido}'`)).toBe(1);
  });

  test('la patente y el chasis no se repiten aunque el auto sea de otro usuario', async ({
    apiAdmin,
    apiUsuario,
    crearCuenta,
  }) => {
    const otro = await crearCuenta();
    const ajeno = await crearAutomovil(otro.api);

    const mismaPatente = await apiUsuario.crearRespuesta('Automoviles', {
      Patente: String(ajeno.Patente),
      NumeroChasis: chasis(),
      AnioFabricacion: 2020,
      Kilometraje: 0,
    });
    expect(mismaPatente.status()).toBe(400);
    expect(await mismaPatente.json()).toEqual([`Ya existe un automóvil con la patente '${ajeno.Patente}'.`]);

    const mismoChasis = await apiUsuario.crearRespuesta('Automoviles', {
      Patente: patente(),
      NumeroChasis: String(ajeno.NumeroChasis),
      AnioFabricacion: 2020,
      Kilometraje: 0,
    });
    expect(mismoChasis.status()).toBe(400);
    expect(await mismoChasis.json()).toEqual([
      `Ya existe un automóvil con el número de chasis '${ajeno.NumeroChasis}'.`,
    ]);
    expect(await apiAdmin.contar('Automoviles', `Patente eq '${ajeno.Patente}'`)).toBe(1);
  });

  test('un texto con solo espacios llega vacío a la API y se rechaza', async ({ apiAdmin }) => {
    const respuesta = await apiAdmin.crearRespuesta('Marcas', { Nombre: '   ' });
    expect(respuesta.status()).toBe(400);
    expect(await apiAdmin.contar('Marcas', `Nombre eq '   '`)).toBe(0);
  });
});
