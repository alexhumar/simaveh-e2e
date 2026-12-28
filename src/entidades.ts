/**
 * Catalogo de las 33 entidades del CRUD generico, tal como las presenta el front
 * (simaveh-ui/src/entities/config.ts y specs/09-presentacion-por-entidad.md).
 * Si el front agrega o renombra una entidad, se actualiza aca.
 */
export interface Entidad {
  set: string;
  slug: string;
  singular: string;
  plural: string;
  /** Genero gramatical: "Nueva marca" / "Nuevo automóvil". */
  femenino: boolean;
  grupo: GrupoMenu;
  /** Clave de texto (Monedas, EquipamientosAirbags, UbicacionesPieza). */
  claveTexto?: boolean;
  /** Sin campos de texto: el listado busca solo por Id ("Buscar por Id..."). */
  soloBusquedaPorId?: boolean;
  /** Catalogo calculado de solo lectura (API 0.19.0): nadie lo crea, edita ni borra, ni el Administrador. */
  soloLectura?: boolean;
}

export const GRUPOS_MENU = [
  'Vehículos',
  'Mantenimiento',
  'Repuestos e insumos',
  'Reparadores',
  'Personas',
  'Geografía',
  'Monedas',
  'Catálogos',
] as const;
export type GrupoMenu = (typeof GRUPOS_MENU)[number];

const e = (
  set: string,
  singular: string,
  plural: string,
  grupo: GrupoMenu,
  opciones: { femenino?: boolean; claveTexto?: boolean; soloBusquedaPorId?: boolean; soloLectura?: boolean } = {},
): Entidad => ({
  set,
  slug: set.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase(),
  singular,
  plural,
  grupo,
  femenino: opciones.femenino ?? false,
  claveTexto: opciones.claveTexto,
  soloBusquedaPorId: opciones.soloBusquedaPorId,
  soloLectura: opciones.soloLectura,
});

export const ENTIDADES: Entidad[] = [
  e('Automoviles', 'Automóvil', 'Automóviles', 'Vehículos'),
  e('ModelosVehiculo', 'Modelo de vehículo', 'Modelos de vehículo', 'Vehículos'),
  e('GruposModelo', 'Grupo de modelo', 'Grupos de modelo', 'Vehículos'),
  e('Marcas', 'Marca', 'Marcas', 'Vehículos', { femenino: true }),
  e('CategoriasMarca', 'Categoría de marca', 'Categorías de marca', 'Vehículos', { femenino: true }),
  e('EquipamientosAirbags', 'Equipamiento de airbags', 'Equipamientos de airbags', 'Vehículos', {
    claveTexto: true,
    soloLectura: true,
  }),
  e('Mantenimientos', 'Mantenimiento', 'Mantenimientos', 'Mantenimiento', { soloBusquedaPorId: true }),
  e('ServiciosReparadores', 'Servicio de reparador', 'Servicios de reparadores', 'Mantenimiento', {
    soloBusquedaPorId: true,
  }),
  e(
    'PeriodicidadesMantenimiento',
    'Periodicidad de mantenimiento',
    'Periodicidades de mantenimiento',
    'Mantenimiento',
    {
      femenino: true,
      soloBusquedaPorId: true,
    },
  ),
  e('Repuestos', 'Repuesto', 'Repuestos', 'Repuestos e insumos'),
  e('KitsRepuestos', 'Kit de repuestos', 'Kits de repuestos', 'Repuestos e insumos'),
  e('Piezas', 'Pieza', 'Piezas', 'Repuestos e insumos', { femenino: true }),
  e('UbicacionesPieza', 'Ubicación de pieza', 'Ubicaciones de pieza', 'Repuestos e insumos', {
    femenino: true,
    claveTexto: true,
    soloLectura: true,
  }),
  e('Aceites', 'Aceite', 'Aceites', 'Repuestos e insumos'),
  e('Fluidos', 'Fluido', 'Fluidos', 'Repuestos e insumos'),
  e('Neumaticos', 'Neumático', 'Neumáticos', 'Repuestos e insumos'),
  e('PresionesNeumatico', 'Presión de neumático', 'Presiones de neumático', 'Repuestos e insumos', {
    femenino: true,
    soloBusquedaPorId: true,
  }),
  e('FuentesEnergia', 'Fuente de energía', 'Fuentes de energía', 'Repuestos e insumos', { femenino: true }),
  e('EntidadesReparadoras', 'Entidad reparadora', 'Entidades reparadoras', 'Reparadores', { femenino: true }),
  e('Reparadores', 'Reparador', 'Reparadores', 'Reparadores'),
  e('Usuarios', 'Usuario', 'Usuarios', 'Personas'),
  e('Telefonos', 'Teléfono', 'Teléfonos', 'Personas', { soloBusquedaPorId: true }),
  e('Direcciones', 'Dirección', 'Direcciones', 'Personas', { femenino: true }),
  e('Paises', 'País', 'Países', 'Geografía'),
  e('Provincias', 'Provincia', 'Provincias', 'Geografía', { femenino: true }),
  e('Partidos', 'Partido', 'Partidos', 'Geografía'),
  e('Localidades', 'Localidad', 'Localidades', 'Geografía', { femenino: true }),
  e('Monedas', 'Moneda', 'Monedas', 'Monedas', { femenino: true, claveTexto: true }),
  e('TiposCambio', 'Tipo de cambio', 'Tipos de cambio', 'Monedas', { soloBusquedaPorId: true }),
  e('TiposDocumento', 'Tipo de documento', 'Tipos de documento', 'Catálogos'),
  e('TiposEntidadReparadora', 'Tipo de entidad reparadora', 'Tipos de entidad reparadora', 'Catálogos'),
  e('TiposFuenteEnergia', 'Tipo de fuente de energía', 'Tipos de fuente de energía', 'Catálogos'),
  e('TiposTelefono', 'Tipo de teléfono', 'Tipos de teléfono', 'Catálogos'),
];

export function entidad(set: string): Entidad {
  const encontrada = ENTIDADES.find((x) => x.set === set);
  if (!encontrada) throw new Error(`Entidad desconocida: ${set}`);
  return encontrada;
}

/** "Nueva marca" / "Nuevo automóvil". */
export const textoNuevo = (x: Entidad) => `${x.femenino ? 'Nueva' : 'Nuevo'} ${x.singular.toLowerCase()}`;

/** "Marca creada." / "Automóvil actualizado." */
export const textoGuardado = (x: Entidad, raiz: 'cread' | 'actualizad' | 'eliminad') =>
  `${x.singular} ${raiz}${x.femenino ? 'a' : 'o'}.`;

/** Entidades que el rol Usuario ve en "Mis datos", en orden alfabetico. */
export const MIS_DATOS = ['Automóviles', 'Mantenimientos', 'Servicios de reparadores', 'Teléfonos'];
