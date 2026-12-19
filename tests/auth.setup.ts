import { test as setup } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { ApiSimaveh, type AltaCuenta } from '../src/api/cliente';
import { crearDatosBase } from '../src/api/fabricas';
import {
  ADMIN_INICIAL,
  CUENTA_ADMIN,
  CUENTA_USUARIO,
  DATOS_BASE,
  DIR_AUTH,
  PASSWORD_E2E,
  SESION_ADMIN,
  SESION_USUARIO,
} from '../src/entorno';
import { estadoConSesion } from '../src/sesion';

/**
 * Prepara la base recien creada, via API:
 *  - Con la cuenta inicial admin/admin (que no se modifica) crea e2e-admin (Administrador) y e2e-usuario (Usuario,
 *    con una persona nueva). Cada una cambia su contraseña, asi no tienen el aviso de "Cambiá tu contraseña".
 *  - Guarda la sesion de cada una como la guarda el front (localStorage), para los proyectos "admin" y "usuario".
 *  - Crea el dataset base (ver `DatosBase` en `src/api/fabricas.ts`) y guarda sus Ids.
 */
setup('cuentas, sesiones y datos base', async () => {
  setup.setTimeout(120_000);
  mkdirSync(DIR_AUTH, { recursive: true });
  const inicial = await ApiSimaveh.conCuenta(ADMIN_INICIAL.usuario, ADMIN_INICIAL.password);
  const passwordInicial = `${PASSWORD_E2E}-inicial`;

  // Con E2E_REUSAR_ENTORNO la base no se recrea y las cuentas pueden existir: se les restablece la contraseña.
  const existentes = await inicial.cuentas();
  const asegurarCuenta = async (alta: AltaCuenta) => {
    const existente = existentes.find((c) => c.usuario === alta.usuario);
    if (existente) await inicial.restablecerPassword(existente.id, alta.password);
    else await inicial.crearCuenta(alta);
  };
  await asegurarCuenta({ usuario: CUENTA_ADMIN.usuario, password: passwordInicial, rol: 'Administrador' });
  await asegurarCuenta({
    usuario: CUENTA_USUARIO.usuario,
    password: passwordInicial,
    rol: 'Usuario',
    nuevoUsuario: CUENTA_USUARIO.persona,
  });
  await inicial.cerrar();

  const sesiones = [];
  for (const { usuario, password } of [CUENTA_ADMIN, CUENTA_USUARIO]) {
    const api = await ApiSimaveh.conCuenta(usuario, passwordInicial);
    const sesion = await api.cambiarPassword(passwordInicial, password);
    await api.cerrar();
    sesiones.push(sesion);
  }
  writeFileSync(SESION_ADMIN, JSON.stringify(estadoConSesion(sesiones[0]), null, 2));
  writeFileSync(SESION_USUARIO, JSON.stringify(estadoConSesion(sesiones[1]), null, 2));

  const admin = await ApiSimaveh.conSesion(sesiones[0]);
  const usuario = await ApiSimaveh.conSesion(sesiones[1]);
  const datos = await crearDatosBase(admin, usuario);
  writeFileSync(DATOS_BASE, JSON.stringify(datos, null, 2));
  await admin.cerrar();
  await usuario.cerrar();
});
