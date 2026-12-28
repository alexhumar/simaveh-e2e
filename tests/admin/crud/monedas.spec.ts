import { expect, test } from '../../../src/fixtures';
import { entero, unico } from '../../../src/datos';
import { entidad, textoGuardado } from '../../../src/entidades';
import { notificacion } from '../../../src/paginas/controles';
import { PaginaDetalle } from '../../../src/paginas/detalle';
import { PaginaFormulario } from '../../../src/paginas/formulario';

const MONEDAS = entidad('Monedas');
const codigo = () => `Q${String.fromCharCode(65 + entero(0, 25))}${String.fromCharCode(65 + entero(0, 25))}`;

// Clave de texto: se carga solo en el alta y forma la URL del detalle.
test('Monedas: la clave de texto es obligatoria en el alta y no se edita', async ({ page, apiAdmin }) => {
  // Nombres unicos: la API no deja repetir el nombre de una moneda (0.18.0).
  const nombre = unico('Moneda');
  const editado = unico('Moneda editada');
  const form = new PaginaFormulario(page, MONEDAS);
  await form.irAlta();
  await form.completarTexto('Nombre', nombre);
  await form.guardar.click();
  await expect(form.errorDe('Id')).toHaveText('Campo obligatorio.');

  let clave = codigo();
  while ((await apiAdmin.obtenerRespuesta('Monedas', clave)).ok()) clave = codigo();
  await form.completarTexto('Id', clave);
  await form.guardar.click();
  await expect(notificacion(page, textoGuardado(MONEDAS, 'cread'))).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/monedas/${clave}$`));
  const detalle = new PaginaDetalle(page, MONEDAS);
  await expect(detalle.titulo).toHaveText(nombre);
  await expect(detalle.valor('Id')).toHaveText(clave);

  await detalle.editar.click();
  await expect(form.texto('Nombre')).toHaveValue(nombre);
  await expect(form.texto('Id')).toHaveCount(0);
  await form.completarTexto('Nombre', editado);
  await form.guardar.click();
  await expect(notificacion(page, textoGuardado(MONEDAS, 'actualizad'))).toBeVisible();
  await expect(detalle.titulo).toHaveText(editado);

  await detalle.eliminarConfirmando();
  await expect(notificacion(page, textoGuardado(MONEDAS, 'eliminad'))).toBeVisible();
  expect((await apiAdmin.obtenerRespuesta('Monedas', clave)).status()).toBe(404);
});
