import { expect, request, test } from '@playwright/test';
import { URL_API } from '../src/entorno';
import {
  IGNORAR_VERSIONES,
  describirPar,
  incompatibilidades,
  mensajeIncompatible,
  versionUi,
  versionesDeclaradas,
} from '../src/versiones';

// Verifica contra lo que realmente corre (por ejemplo, servidores reutilizados con E2E_REUSAR_ENTORNO).
// Si falla, Playwright saltea "setup" y todos los proyectos que dependen de el.
test('las versiones de la API y la UI son compatibles con esta version de los tests', async () => {
  const contexto = await request.newContext({ baseURL: URL_API });
  const respuesta = await contexto.get('/version');
  expect(respuesta.ok(), 'GET /version').toBe(true);
  const { version: api } = (await respuesta.json()) as { version: string };
  await contexto.dispose();

  const encontradas = { api, ui: versionUi() };
  const declaracion = versionesDeclaradas();
  test
    .info()
    .annotations.push(
      { type: 'Tests e2e', description: declaracion.version },
      { type: 'Versiones', description: describirPar(encontradas) },
      { type: 'Compatibilidad', description: describirPar(declaracion.compatibilidad) },
    );

  const problemas = incompatibilidades(encontradas, declaracion);
  if (problemas.length > 0 && IGNORAR_VERSIONES) {
    test.info().annotations.push({ type: 'Advertencia', description: mensajeIncompatible(problemas, declaracion) });
    return;
  }
  expect(problemas, mensajeIncompatible(problemas, declaracion)).toEqual([]);
});
