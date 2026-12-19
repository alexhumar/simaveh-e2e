import { entero, isoArgentina, patente, unico } from '../datos';
import type { ApiSimaveh, Clave, Registro } from './cliente';

/**
 * Fabricas de datos via API. Preparan las precondiciones de los tests (lo que no se esta probando) en pocos pedidos.
 * Cada una devuelve el registro creado, con su Id.
 */

export type ConId = Registro & { Id: Clave };

/** Primer registro de un set (catalogos sembrados: Marcas, Monedas, TiposDocumento, ...). */
export async function primero(api: ApiSimaveh, set: string, filtro?: string): Promise<ConId> {
  const params: Record<string, string | number> = { $top: 1, $orderby: 'Id' };
  if (filtro) params.$filter = filtro;
  const [r] = await api.listar<ConId>(set, params);
  if (!r) throw new Error(`No hay registros en ${set}${filtro ? ` con ${filtro}` : ''}`);
  return r;
}

export async function crearMarca(api: ApiSimaveh, nombre = unico('Marca')) {
  return api.crear('Marcas', { Nombre: nombre });
}

export async function crearCategoriaMarca(api: ApiSimaveh, nombre = unico('Categoria')) {
  return api.crear('CategoriasMarca', { Nombre: nombre });
}

export async function crearGrupoModelo(api: ApiSimaveh, marcaId?: Clave, nombre = unico('Grupo')) {
  const grupo = await api.crear('GruposModelo', { Nombre: nombre });
  if (marcaId !== undefined) await api.asignar('GruposModelo', grupo.Id, 'Marca', 'Marcas', marcaId);
  return grupo;
}

export async function crearModeloVehiculo(api: ApiSimaveh, grupoId?: Clave, version = unico('Modelo')) {
  const modelo = await api.crear('ModelosVehiculo', { Version: version });
  if (grupoId !== undefined) await api.asignar('ModelosVehiculo', modelo.Id, 'GrupoModelo', 'GruposModelo', grupoId);
  return modelo;
}

export async function crearPieza(api: ApiSimaveh, nombre = unico('Pieza')) {
  return api.crear('Piezas', { Nombre: nombre, Descripcion: `Descripción de ${nombre}` });
}

export async function crearRepuesto(
  api: ApiSimaveh,
  opciones: { codigo?: string; piezaId?: Clave; marcaId?: Clave } = {},
) {
  const codigo = opciones.codigo ?? unico('REP').replace(/ /g, '-').toUpperCase();
  const repuesto = await api.crear('Repuestos', { CodigoIdentificador: codigo });
  if (opciones.piezaId !== undefined)
    await api.asignar('Repuestos', repuesto.Id, 'TargetMantenimiento', 'Piezas', opciones.piezaId);
  if (opciones.marcaId !== undefined) await api.asignar('Repuestos', repuesto.Id, 'Marca', 'Marcas', opciones.marcaId);
  return repuesto;
}

export async function crearKit(api: ApiSimaveh, repuestoIds: Clave[] = [], nombre = unico('Kit')) {
  const kit = await api.crear('KitsRepuestos', { Nombre: nombre, Descripcion: `Descripción de ${nombre}` });
  for (const id of repuestoIds) await api.agregar('KitsRepuestos', kit.Id, 'Repuestos', 'Repuestos', id);
  return kit;
}

export interface DatosAutomovil {
  Patente?: string;
  NumeroChasis?: string;
  AnioFabricacion?: number;
  Kilometraje?: number;
  CodigoColorPintura?: string | null;
}

/**
 * Automovil. Si lo crea una cuenta de rol Usuario, la API lo deja a su nombre; si lo crea un administrador,
 * se puede indicar el dueño (`usuarioId`).
 */
export async function crearAutomovil(
  api: ApiSimaveh,
  datos: DatosAutomovil = {},
  relaciones: { modeloId?: Clave; usuarioId?: Clave } = {},
) {
  const auto = await api.crear('Automoviles', {
    Patente: patente(),
    NumeroChasis: `CH${entero(100000, 999999)}`,
    AnioFabricacion: 2020,
    Kilometraje: 10000,
    CodigoColorPintura: null,
    ...datos,
  });
  if (relaciones.modeloId !== undefined)
    await api.asignar('Automoviles', auto.Id, 'ModeloVehiculo', 'ModelosVehiculo', relaciones.modeloId);
  if (relaciones.usuarioId !== undefined)
    await api.asignar('Automoviles', auto.Id, 'Usuario', 'Usuarios', relaciones.usuarioId);
  return auto;
}

export interface DatosServicio {
  FechaInicio?: string;
  FechaFin?: string;
  MontoManoObra?: number;
  KilometrajeVehiculo?: number;
}

/** Servicio creado desde su automovil (sirve para las dos cuentas: es el alta que admite el rol Usuario). */
export async function crearServicio(api: ApiSimaveh, automovilId: Clave, datos: DatosServicio = {}) {
  return api.crearDesde('Automoviles', automovilId, 'ServiciosReparadores', {
    FechaInicio: isoArgentina(2026, 1, 10, 9, 0),
    FechaFin: isoArgentina(2026, 1, 10, 18, 0),
    MontoManoObra: 15000,
    KilometrajeVehiculo: 12000,
    ...datos,
  });
}

/** Mantenimiento creado desde su servicio, con un recambio opcional (Repuestos o KitsRepuestos). */
export async function crearMantenimiento(
  api: ApiSimaveh,
  servicioId: Clave,
  datos: { Accion?: 'Reparacion' | 'Reemplazo'; MontoRecambio?: number } = {},
  recambio?: { set: 'Repuestos' | 'KitsRepuestos'; id: Clave },
) {
  const m = await api.crearDesde('ServiciosReparadores', servicioId, 'Mantenimientos', {
    Accion: 'Reparacion',
    MontoRecambio: 5000,
    ...datos,
  });
  if (recambio) await api.asignar('Mantenimientos', m.Id, 'Recambio', recambio.set, recambio.id);
  return m;
}

export async function crearPeriodicidad(
  api: ApiSimaveh,
  datos: {
    Kilometros?: number | null;
    Dias?: number | null;
    Meses?: number | null;
    Anios?: number | null;
    EsDefault?: boolean;
  },
  relaciones: { repuestoId?: Clave; modeloId?: Clave } = {},
) {
  const p = await api.crear('PeriodicidadesMantenimiento', {
    Kilometros: null,
    Dias: null,
    Meses: null,
    Anios: null,
    EsDefault: false,
    ...datos,
  });
  if (relaciones.repuestoId !== undefined)
    await api.asignar('PeriodicidadesMantenimiento', p.Id, 'Repuesto', 'Repuestos', relaciones.repuestoId);
  if (relaciones.modeloId !== undefined)
    await api.asignar('PeriodicidadesMantenimiento', p.Id, 'ModeloVehiculo', 'ModelosVehiculo', relaciones.modeloId);
  return p;
}

export async function crearReparador(api: ApiSimaveh, apellido = unico('Reparador')) {
  return api.crear('Reparadores', {
    Nombre: 'Rubén',
    Apellido: apellido,
    NumeroDocumento: String(entero(20000000, 45000000)),
  });
}

export async function crearUsuarioDominio(api: ApiSimaveh, apellido = unico('Persona')) {
  return api.crear('Usuarios', {
    Nombre: 'Paula',
    Apellido: apellido,
    NumeroDocumento: String(entero(20000000, 45000000)),
  });
}

/**
 * Dataset base: un registro propio de las entidades de catalogo y de uso, con sus relaciones, para que el smoke
 * recorra el detalle y la edicion de las 33 entidades. Varias ya vienen sembradas desde la API 0.13, pero la suite no
 * depende de esos datos. Lo crea el proyecto "setup" con la cuenta e2e-admin; los vehiculos, el servicio, el
 * mantenimiento y el telefono son de la persona de e2e-usuario.
 */
export interface DatosBase {
  /** Sufijo de los nombres del dataset de esta corrida ("E2E Base Modelo <sufijo>"). */
  sufijo: string;
  modeloNombre: string;
  kitNombre: string;
  tallerNombre: string;
  reparadorApellido: string;
  marcaId: number;
  categoriaMarcaId: number;
  grupoModeloId: number;
  modeloId: number;
  piezaId: number;
  aceiteId: number;
  fluidoId: number;
  repuestoId: number;
  repuestoCodigo: string;
  kitId: number;
  neumaticoId: number;
  presionId: number;
  periodicidadId: number;
  direccionId: number;
  entidadReparadoraId: number;
  reparadorId: number;
  tipoCambioId: number;
  usuarioPersonaId: number;
  automovilId: number;
  automovilPatente: string;
  servicioId: number;
  mantenimientoId: number;
  telefonoId: number;
}

export async function crearDatosBase(admin: ApiSimaveh, usuario: ApiSimaveh): Promise<DatosBase> {
  const id = (r: ConId) => Number(r.Id);
  // Nombres unicos por corrida: con E2E_REUSAR_ENTORNO el setup se repite sobre la misma base.
  const sufijo = Date.now().toString(36).slice(-6);
  const n = (texto: string) => `E2E Base ${texto} ${sufijo}`;
  const marca = await primero(admin, 'Marcas');
  const categoria = await primero(admin, 'CategoriasMarca');
  const grupo = await crearGrupoModelo(admin, marca.Id, n('Grupo'));
  const modelo = await crearModeloVehiculo(admin, grupo.Id, n('Modelo'));
  await admin.asignar(
    'ModelosVehiculo',
    modelo.Id,
    'Airbags',
    'EquipamientosAirbags',
    (await primero(admin, 'EquipamientosAirbags')).Id,
  );
  await admin.asignar(
    'ModelosVehiculo',
    modelo.Id,
    'TipoFuenteEnergia',
    'TiposFuenteEnergia',
    (await primero(admin, 'TiposFuenteEnergia')).Id,
  );

  const pieza = await crearPieza(admin, n('Pieza'));
  await admin.asignar(
    'Piezas',
    pieza.Id,
    'UbicacionPieza',
    'UbicacionesPieza',
    (await primero(admin, 'UbicacionesPieza')).Id,
  );
  const aceite = await admin.crear('Aceites', {
    Nombre: n('Aceite'),
    Descripcion: 'Aceite sintético',
    ViscosidadSAEBajaTemperatura: 10,
    ViscosidadSAEAltaTemperatura: 40,
  });
  const fluido = await admin.crear('Fluidos', { Nombre: n('Fluido'), Descripcion: 'Líquido refrigerante' });
  const repuestoCodigo = `E2E-BASE-REP-${sufijo.toUpperCase()}`;
  const repuesto = await crearRepuesto(admin, { codigo: repuestoCodigo, piezaId: pieza.Id, marcaId: marca.Id });
  const kit = await crearKit(admin, [repuesto.Id], n('Kit'));
  await admin.asignar('KitsRepuestos', kit.Id, 'Marca', 'Marcas', marca.Id);

  const neumatico = await admin.crear('Neumaticos', {
    Modelo: n('Neumatico'),
    Tipo: 'Pasajero',
    ConstruccionCarcasa: 'Radial',
    RelacionAnchoAlto: 65,
    DiametroLLanta: 15,
    AnchuraSeccionalNominal: 195,
    IndiceCarga: 91,
    IndiceVelocidad: 'H',
  });
  await admin.asignar('Neumaticos', neumatico.Id, 'Marca', 'Marcas', marca.Id);
  const presion = await admin.crear('PresionesNeumatico', {
    RuedasDelanteras: 32,
    RuedasTraseras: 30,
    VehiculoCargado: false,
  });
  await admin.asignar('PresionesNeumatico', presion.Id, 'Neumatico', 'Neumaticos', neumatico.Id);
  const periodicidad = await crearPeriodicidad(
    admin,
    { Kilometros: 100000 },
    { repuestoId: repuesto.Id, modeloId: modelo.Id },
  );

  const direccion = await admin.crear('Direcciones', { Calle: n('Calle'), NumeroCalle: 123 });
  await admin.asignar(
    'Direcciones',
    direccion.Id,
    'Localidad',
    'Localidades',
    (await primero(admin, 'Localidades')).Id,
  );
  const taller = await admin.crear('EntidadesReparadoras', { Nombre: n('Taller') });
  await admin.asignar(
    'EntidadesReparadoras',
    taller.Id,
    'TipoEntidadReparadora',
    'TiposEntidadReparadora',
    (await primero(admin, 'TiposEntidadReparadora')).Id,
  );
  await admin.asignar('EntidadesReparadoras', taller.Id, 'Direccion', 'Direcciones', direccion.Id);
  const reparador = await crearReparador(admin, n('Reparador'));
  await admin.asignar(
    'Reparadores',
    reparador.Id,
    'TipoDocumento',
    'TiposDocumento',
    (await primero(admin, 'TiposDocumento')).Id,
  );
  await admin.agregar('EntidadesReparadoras', taller.Id, 'Reparadores', 'Reparadores', reparador.Id);

  const tipoCambio = await admin.crear('TiposCambio', {
    CoeficienteCambio: 1050.5,
    Fecha: isoArgentina(2026, 1, 15, 12, 0),
  });
  await admin.asignar('TiposCambio', tipoCambio.Id, 'MonedaOrigen', 'Monedas', 'USD');
  await admin.asignar('TiposCambio', tipoCambio.Id, 'MonedaDestino', 'Monedas', 'ARS');

  // Datos de la persona de e2e-usuario: los crea esa cuenta, por las altas que le permite la API.
  const usuarioPersonaId = usuario.cuenta.usuarioId!;
  const auto = await crearAutomovil(usuario, { Kilometraje: 10000 }, { modeloId: modelo.Id });
  const servicio = await crearServicio(usuario, auto.Id, { KilometrajeVehiculo: 12000 });
  await usuario.asignar('ServiciosReparadores', servicio.Id, 'EntidadReparadora', 'EntidadesReparadoras', taller.Id);
  await usuario.asignar('ServiciosReparadores', servicio.Id, 'MonedaMontoManoObra', 'Monedas', 'ARS');
  const mantenimiento = await crearMantenimiento(
    usuario,
    servicio.Id,
    { Accion: 'Reparacion' },
    { set: 'Repuestos', id: repuesto.Id },
  );
  await usuario.asignar('Mantenimientos', mantenimiento.Id, 'Reparador', 'Reparadores', reparador.Id);
  const telefono = await usuario.crearDesde('Usuarios', usuarioPersonaId, 'Telefonos', { Numero: 1144445555 });
  await usuario.asignar(
    'Telefonos',
    telefono.Id,
    'TipoTelefono',
    'TiposTelefono',
    (await primero(admin, 'TiposTelefono')).Id,
  );

  return {
    sufijo,
    modeloNombre: String(modelo.Version),
    kitNombre: String(kit.Nombre),
    tallerNombre: String(taller.Nombre),
    reparadorApellido: String(reparador.Apellido),
    marcaId: id(marca),
    categoriaMarcaId: id(categoria),
    grupoModeloId: id(grupo),
    modeloId: id(modelo),
    piezaId: id(pieza),
    aceiteId: id(aceite),
    fluidoId: id(fluido),
    repuestoId: id(repuesto),
    repuestoCodigo,
    kitId: id(kit),
    neumaticoId: id(neumatico),
    presionId: id(presion),
    periodicidadId: id(periodicidad),
    direccionId: id(direccion),
    entidadReparadoraId: id(taller),
    reparadorId: id(reparador),
    tipoCambioId: id(tipoCambio),
    usuarioPersonaId,
    automovilId: id(auto),
    automovilPatente: String(auto.Patente),
    servicioId: id(servicio),
    mantenimientoId: id(mantenimiento),
    telefonoId: id(telefono),
  };
}
