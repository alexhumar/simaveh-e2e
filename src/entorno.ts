import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Configuracion del entorno e2e. Todo tiene default; se puede cambiar con variables de entorno o un `.env`. */

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ruta = (valor: string) => path.resolve(RAIZ, valor);

export const DIR_API = ruta(process.env.SIMAVEH_API_DIR ?? '../simaveh');
export const DIR_UI = ruta(process.env.SIMAVEH_UI_DIR ?? '../simaveh-ui');

export const PUERTO_DB = Number(process.env.E2E_DB_PORT ?? 55432);
export const PUERTO_API = Number(process.env.E2E_API_PORT ?? 5180);
export const PUERTO_UI = Number(process.env.E2E_UI_PORT ?? 5174);

export const URL_API = `http://localhost:${PUERTO_API}`;
export const URL_UI = `http://localhost:${PUERTO_UI}`;
/** Raiz del servicio OData: base de los enlaces `@odata.id` de los `$ref`. */
export const RAIZ_ODATA = `${URL_API}/simaveh/`;

export const CONEXION_DB = `Host=localhost;Port=${PUERTO_DB};Database=simaveh;Username=simaveh-usr;Password=simaveh`;

/** Sesiones y datos que prepara el proyecto "setup". */
export const DIR_AUTH = path.join(RAIZ, '.auth');
export const SESION_ADMIN = path.join(DIR_AUTH, 'admin.json');
export const SESION_USUARIO = path.join(DIR_AUTH, 'usuario.json');
export const DATOS_BASE = path.join(DIR_AUTH, 'datos-base.json');

/** Clave del localStorage donde el front guarda la sesion (simaveh-ui/src/core/auth/session.ts). */
export const CLAVE_SESION = 'simaveh.sesion';

/** Cuenta inicial que crea la API en una base vacia. La suite no le cambia la contraseña. */
export const ADMIN_INICIAL = { usuario: 'admin', password: 'admin' };

/** Contraseña que cumple la politica (8 caracteres, un numero y una minuscula) para las cuentas de la suite. */
export const PASSWORD_E2E = 'e2e-clave-2026';

/** Cuentas que crea el proyecto "setup" y usan los proyectos "admin" y "usuario". */
export const CUENTA_ADMIN = { usuario: 'e2e-admin', password: PASSWORD_E2E };
export const CUENTA_USUARIO = {
  usuario: 'e2e-usuario',
  password: PASSWORD_E2E,
  persona: { nombre: 'Ulises', apellido: 'E2E Usuario', numeroDocumento: '30111222' },
};
