import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ApiSimaveh, type Cuenta, type RespuestaLogin } from './api/cliente';
import type { DatosBase } from './api/fabricas';
import { crearUsuarioDominio } from './api/fabricas';
import { unico } from './datos';
import { CUENTA_ADMIN, CUENTA_USUARIO, DATOS_BASE, PASSWORD_E2E } from './entorno';

/** Cuenta descartable creada por un test, con su sesion ya iniciada (y la contraseña ya cambiada). */
export interface CuentaDePrueba {
  cuenta: Cuenta;
  password: string;
  sesion: RespuestaLogin;
  api: ApiSimaveh;
}

interface FixturesDeTest {
  /**
   * Crea una cuenta descartable. Por defecto: rol Usuario con una persona nueva, contraseña cambiada (sin aviso).
   * Sirve para lo que no se puede hacer con las cuentas compartidas: cambiar contraseña, bloquear, borrar...
   */
  crearCuenta: (opciones?: {
    rol?: 'Administrador' | 'Usuario';
    debeCambiarPassword?: boolean;
    conPersona?: boolean;
  }) => Promise<CuentaDePrueba>;
}

interface FixturesDeWorker {
  /** API con la cuenta e2e-admin (Administrador). */
  apiAdmin: ApiSimaveh;
  /** API con la cuenta e2e-usuario (rol Usuario, vinculada a una persona). */
  apiUsuario: ApiSimaveh;
  /** Ids del dataset base que crea el proyecto "setup". */
  datosBase: DatosBase;
}

export const test = base.extend<FixturesDeTest, FixturesDeWorker>({
  apiAdmin: [
    async ({}, use) => {
      const api = await ApiSimaveh.conCuenta(CUENTA_ADMIN.usuario, CUENTA_ADMIN.password);
      await use(api);
      await api.cerrar();
    },
    { scope: 'worker' },
  ],
  apiUsuario: [
    async ({}, use) => {
      const api = await ApiSimaveh.conCuenta(CUENTA_USUARIO.usuario, CUENTA_USUARIO.password);
      await use(api);
      await api.cerrar();
    },
    { scope: 'worker' },
  ],
  datosBase: [
    async ({}, use) => {
      await use(JSON.parse(readFileSync(DATOS_BASE, 'utf8')) as DatosBase);
    },
    { scope: 'worker' },
  ],
  crearCuenta: async ({ apiAdmin }, use) => {
    const creadas: CuentaDePrueba[] = [];
    await use(async ({ rol = 'Usuario', debeCambiarPassword = false, conPersona = true } = {}) => {
      const usuario = unico('cuenta').toLowerCase().replace(/ /g, '-');
      const inicial = `${PASSWORD_E2E}-i`;
      let usuarioId: number | null = null;
      if (conPersona && rol === 'Administrador') usuarioId = Number((await crearUsuarioDominio(apiAdmin)).Id);
      const cuenta = await apiAdmin.crearCuenta({
        usuario,
        password: inicial,
        rol,
        usuarioId,
        nuevoUsuario:
          rol === 'Usuario' ? { nombre: 'Carla', apellido: unico('Titular'), numeroDocumento: '27123456' } : undefined,
      });
      let api = await ApiSimaveh.conCuenta(usuario, inicial);
      let password = inicial;
      if (!debeCambiarPassword) {
        const sesion = await api.cambiarPassword(inicial, PASSWORD_E2E);
        await api.cerrar();
        api = await ApiSimaveh.conSesion(sesion);
        password = PASSWORD_E2E;
      }
      const creada = { cuenta: api.cuenta ?? cuenta, password, sesion: api.sesion, api };
      creadas.push(creada);
      return creada;
    });
    for (const c of creadas) {
      await c.api.cerrar();
      // Puede haberla borrado el propio test.
      await apiAdmin.borrarCuenta(c.cuenta.id).catch(() => undefined);
    }
  },
});

export { expect };
