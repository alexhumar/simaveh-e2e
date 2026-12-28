import { request, type APIRequestContext, type APIResponse } from '@playwright/test';
import { RAIZ_ODATA, URL_API } from '../entorno';

export type Registro = Record<string, unknown>;
export type Clave = number | string;

/** Respuesta de `POST /auth/login`, `POST /auth/refrescar` y `POST /auth/cambiar-password`. */
export interface RespuestaLogin {
  token: string;
  expiraEn: string;
  tokenRefresco: string;
  tokenRefrescoExpiraEn: string;
  cuenta: Cuenta;
}

export interface Cuenta {
  id: number;
  usuario: string;
  email: string | null;
  roles: string[];
  usuarioId: number | null;
  bloqueada: boolean;
  debeCambiarPassword: boolean;
}

export interface AltaCuenta {
  usuario: string;
  password: string;
  rol: 'Administrador' | 'Usuario';
  email?: string | null;
  usuarioId?: number | null;
  nuevoUsuario?: { nombre: string; apellido: string; numeroDocumento: string };
}

/** Clave en formato OData: `1` o `'ARS'`. */
export const claveOData = (clave: Clave) =>
  typeof clave === 'number' ? String(clave) : `'${clave.replace(/'/g, "''")}'`;

/** URL absoluta de una entidad: la de `@odata.id` en los `$ref` y la de `Nav@odata.bind` en los cuerpos. */
export const urlEntidad = (set: string, clave: Clave) => `${RAIZ_ODATA}${set}(${claveOData(clave)})`;

const enlace = (set: string, clave: Clave) => ({ '@odata.id': urlEntidad(set, clave) });

async function exigir(respuesta: APIResponse, operacion: string): Promise<APIResponse> {
  if (!respuesta.ok()) {
    throw new Error(`${operacion} respondio ${respuesta.status()}: ${await respuesta.text()}`);
  }
  return respuesta;
}

/** Login directo contra la API (sin UI). */
export async function login(usuario: string, password: string): Promise<RespuestaLogin> {
  const contexto = await request.newContext({ baseURL: URL_API });
  try {
    const r = await exigir(await contexto.post('/auth/login', { data: { usuario, password } }), `Login de ${usuario}`);
    return (await r.json()) as RespuestaLogin;
  } finally {
    await contexto.dispose();
  }
}

/**
 * `POST /auth/refrescar` directo contra la API (anonimo), sin exigir que sea exitoso: el codigo HTTP y, si se renovo,
 * la sesion nueva.
 */
export async function refrescar(tokenRefresco: string): Promise<{ status: number; sesion?: RespuestaLogin }> {
  const contexto = await request.newContext({ baseURL: URL_API });
  try {
    const r = await contexto.post('/auth/refrescar', { data: { tokenRefresco } });
    return r.ok() ? { status: r.status(), sesion: (await r.json()) as RespuestaLogin } : { status: r.status() };
  } finally {
    await contexto.dispose();
  }
}

/**
 * Cliente de la API con el token de una cuenta. Sirve para **preparar** datos (precondiciones) y para verificar lo
 * que hizo la UI. Lo que se prueba, se prueba por la UI.
 */
export class ApiSimaveh {
  private constructor(
    private readonly contexto: APIRequestContext,
    readonly sesion: RespuestaLogin,
  ) {}

  static async conCuenta(usuario: string, password: string): Promise<ApiSimaveh> {
    return ApiSimaveh.conSesion(await login(usuario, password));
  }

  static async conSesion(sesion: RespuestaLogin): Promise<ApiSimaveh> {
    const contexto = await request.newContext({
      baseURL: URL_API,
      extraHTTPHeaders: { Authorization: `Bearer ${sesion.token}` },
    });
    return new ApiSimaveh(contexto, sesion);
  }

  get cuenta() {
    return this.sesion.cuenta;
  }

  async cerrar() {
    await this.contexto.dispose();
  }

  // ---- OData ----

  async listar<T = Registro>(set: string, params: Record<string, string | number | boolean> = {}): Promise<T[]> {
    const r = await exigir(await this.contexto.get(`/simaveh/${set}`, { params }), `GET ${set}`);
    return ((await r.json()) as { value: T[] }).value;
  }

  async contar(set: string, filtro?: string): Promise<number> {
    const params: Record<string, string | number | boolean> = { $top: 0, $count: true };
    if (filtro) params.$filter = filtro;
    const r = await exigir(await this.contexto.get(`/simaveh/${set}`, { params }), `GET ${set} $count`);
    return ((await r.json()) as { '@odata.count': number })['@odata.count'];
  }

  async obtener<T = Registro>(set: string, clave: Clave, params: Record<string, string> = {}): Promise<T> {
    const r = await exigir(
      await this.contexto.get(`/simaveh/${set}(${claveOData(clave)})`, { params }),
      `GET ${set}(${clave})`,
    );
    return (await r.json()) as T;
  }

  /** Respuesta cruda de un GET (para verificar 404 por propiedad, por ejemplo). */
  async obtenerRespuesta(set: string, clave: Clave): Promise<APIResponse> {
    return this.contexto.get(`/simaveh/${set}(${claveOData(clave)})`);
  }

  async crear<T extends Registro = Registro>(set: string, datos: Registro): Promise<T & { Id: Clave }> {
    const r = await exigir(await this.contexto.post(`/simaveh/${set}`, { data: datos }), `POST ${set}`);
    return (await r.json()) as T & { Id: Clave };
  }

  /** `POST` sin exigir exito: para verificar el codigo y los mensajes de un rechazo. */
  async crearRespuesta(set: string, datos: Registro): Promise<APIResponse> {
    return this.contexto.post(`/simaveh/${set}`, { data: datos });
  }

  /** Alta desde el padre: `POST /Padre(k)/Navegacion`. */
  async crearDesde<T extends Registro = Registro>(
    setPadre: string,
    clavePadre: Clave,
    navegacion: string,
    datos: Registro,
  ): Promise<T & { Id: Clave }> {
    const r = await exigir(
      await this.contexto.post(`/simaveh/${setPadre}(${claveOData(clavePadre)})/${navegacion}`, { data: datos }),
      `POST ${setPadre}(${clavePadre})/${navegacion}`,
    );
    return (await r.json()) as T & { Id: Clave };
  }

  async modificar(set: string, clave: Clave, datos: Registro): Promise<void> {
    await exigir(
      await this.contexto.patch(`/simaveh/${set}(${claveOData(clave)})`, { data: datos }),
      `PATCH ${set}(${clave})`,
    );
  }

  async borrar(set: string, clave: Clave): Promise<void> {
    await exigir(await this.borrarRespuesta(set, clave), `DELETE ${set}(${clave})`);
  }

  /** `DELETE` sin exigir exito: para verificar el codigo de un rechazo. */
  async borrarRespuesta(set: string, clave: Clave): Promise<APIResponse> {
    return this.contexto.delete(`/simaveh/${set}(${claveOData(clave)})`);
  }

  /** Asigna una relacion simple: `PUT /Set(k)/Nav/$ref`. */
  async asignar(set: string, clave: Clave, navegacion: string, setDestino: string, claveDestino: Clave) {
    await exigir(
      await this.contexto.put(`/simaveh/${set}(${claveOData(clave)})/${navegacion}/$ref`, {
        data: enlace(setDestino, claveDestino),
      }),
      `PUT ${set}(${clave})/${navegacion}/$ref`,
    );
  }

  /** Agrega a una coleccion: `POST /Set(k)/Nav/$ref`. */
  async agregar(set: string, clave: Clave, navegacion: string, setDestino: string, claveDestino: Clave) {
    await exigir(
      await this.contexto.post(`/simaveh/${set}(${claveOData(clave)})/${navegacion}/$ref`, {
        data: enlace(setDestino, claveDestino),
      }),
      `POST ${set}(${clave})/${navegacion}/$ref`,
    );
  }

  // ---- Cuentas (/auth) ----

  async cuentas(): Promise<Cuenta[]> {
    const r = await exigir(await this.contexto.get('/auth/cuentas'), 'GET /auth/cuentas');
    return (await r.json()) as Cuenta[];
  }

  async crearCuenta(alta: AltaCuenta): Promise<Cuenta> {
    const r = await exigir(
      await this.contexto.post('/auth/cuentas', {
        data: { email: null, usuarioId: null, ...alta },
      }),
      `Alta de la cuenta ${alta.usuario}`,
    );
    return (await r.json()) as Cuenta;
  }

  async modificarCuenta(
    id: number,
    datos: { email?: string | null; rol: string; bloqueada: boolean; usuarioId?: number | null },
  ): Promise<void> {
    await exigir(await this.contexto.put(`/auth/cuentas/${id}`, { data: datos }), `PUT /auth/cuentas/${id}`);
  }

  async restablecerPassword(id: number, password: string): Promise<void> {
    await exigir(
      await this.contexto.post(`/auth/cuentas/${id}/password`, { data: { password } }),
      `Restablecer contraseña ${id}`,
    );
  }

  async borrarCuenta(id: number): Promise<void> {
    await exigir(await this.contexto.delete(`/auth/cuentas/${id}`), `DELETE /auth/cuentas/${id}`);
  }

  async cambiarPassword(passwordActual: string, passwordNueva: string): Promise<RespuestaLogin> {
    const r = await exigir(
      await this.contexto.post('/auth/cambiar-password', { data: { passwordActual, passwordNueva } }),
      'Cambio de contraseña',
    );
    return (await r.json()) as RespuestaLogin;
  }

  async version(): Promise<string> {
    const r = await exigir(await this.contexto.get('/version'), 'GET /version');
    return ((await r.json()) as { version: string }).version;
  }
}
