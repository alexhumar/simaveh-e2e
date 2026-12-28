import type { ApiSimaveh } from './api/cliente';
import { crearGrupoModelo, crearMarca, crearPieza, type ConId } from './api/fabricas';
import { dni, unico } from './datos';

/**
 * Datos del CRUD guiado por datos (`tests/admin/crud/escrituras.spec.ts`): alta, edicion y baja desde la interfaz de
 * las entidades que no tienen un test de escritura propio. Las que si lo tienen (Marcas, Monedas, Grupos de modelo,
 * Automoviles, Servicios, Mantenimientos, Telefonos, Tipos de cambio y Periodicidades) y los catalogos de solo
 * lectura no figuran aca.
 *
 * Cada caso carga los campos obligatorios (y algun opcional) y, si la entidad tiene relaciones simples, al menos una:
 * el destino se crea por API con un nombre unico, para que el buscador muestre una sola opcion.
 */

/** Entidades con un test de escritura propio en `tests/admin/crud/` (por eso no tienen caso aca). */
export const CON_TEST_PROPIO = [
  'Marcas',
  'Monedas',
  'GruposModelo',
  'Automoviles',
  'ServiciosReparadores',
  'Mantenimientos',
  'Telefonos',
  'TiposCambio',
  'PeriodicidadesMantenimiento',
];

/** Un campo del formulario: como se carga y como se ve despues en el detalle. */
export type Campo =
  /** Texto o numero (`textbox`). `muestra`: como lo muestra el detalle, si no es el mismo texto. */
  | { texto: string; valor: string; muestra?: string }
  /** Enum (`mat-select`), por la etiqueta de la opcion. */
  | { opcion: string; valor: string }
  /** Interruptor: se activa; el detalle muestra "Sí". */
  | { interruptor: string }
  /** Relacion simple (buscador). `tipo`: el tipo concreto de una relacion a un tipo abstracto. */
  | { relacion: string; valor: string; tipo?: string; busqueda?: string };

export interface DatosEscritura {
  alta: Campo[];
  /** Titulo del detalle despues del alta (su campo de presentacion). */
  titulo: string;
  edicion: Campo[];
  tituloEditado: string;
}

export interface CasoEscritura {
  set: string;
  /** Prepara por API las relaciones y arma los datos (unicos en cada corrida). */
  preparar: (contexto: { api: ApiSimaveh }) => Promise<DatosEscritura>;
}

/** Neumatico con los datos obligatorios y un modelo unico; devuelve el modelo. */
async function crearNeumatico(api: ApiSimaveh) {
  const modelo = unico('Neumatico');
  await api.crear('Neumaticos', {
    Modelo: modelo,
    Tipo: 'Pasajero',
    ConstruccionCarcasa: 'Radial',
    DiametroLLanta: 15,
    AnchuraSeccionalNominal: 195,
    IndiceCarga: 91,
    IndiceVelocidad: 'H',
  });
  return modelo;
}

/** Codigo en mayusculas, sin espacios: "E2E-REP-<sello>". */
const codigo = (prefijo: string) => unico(prefijo).replace(/ /g, '-').toUpperCase();

/** Crea un registro con un nombre unico y devuelve ese nombre. */
async function conNombre(api: ApiSimaveh, set: string, prefijo: string, datos: Record<string, unknown> = {}) {
  const nombre = unico(prefijo);
  await api.crear(set, { Nombre: nombre, ...datos });
  return nombre;
}

/** Catalogo simple con nombre y descripcion opcional (tipos de documento, telefono, ...). */
const catalogo = (prefijo: string) => async (): Promise<DatosEscritura> => {
  const nombre = unico(prefijo);
  const editado = unico(`${prefijo} editado`);
  return {
    alta: [
      { texto: 'Nombre', valor: nombre },
      { texto: 'Descripción', valor: 'Descripción de prueba' },
    ],
    titulo: nombre,
    edicion: [
      { texto: 'Nombre', valor: editado },
      { texto: 'Descripción', valor: 'Descripción editada' },
    ],
    tituloEditado: editado,
  };
};

/** Persona (Reparador o Usuario): nombre, apellido y DNI (el formato depende del tipo de documento). */
const persona = (prefijo: string) => async (): Promise<DatosEscritura> => {
  const apellido = unico(prefijo);
  const editado = unico(`${prefijo} editado`);
  return {
    alta: [
      { texto: 'Nombre', valor: 'Lucía' },
      { texto: 'Apellido', valor: apellido },
      { texto: 'Número documento', valor: dni() },
      { relacion: 'Tipo documento', valor: 'DNI' },
    ],
    titulo: `${apellido}, Lucía`,
    edicion: [
      { texto: 'Apellido', valor: editado },
      { texto: 'Número documento', valor: dni() },
    ],
    tituloEditado: `${editado}, Lucía`,
  };
};

/** Entidad con solo un nombre y, opcionalmente, una relacion a un registro creado por API. */
const conPadre =
  (prefijo: string, relacion?: { etiqueta: string; crear: (api: ApiSimaveh) => Promise<string> }) =>
  async ({ api }: { api: ApiSimaveh }): Promise<DatosEscritura> => {
    const nombre = unico(prefijo);
    const editado = unico(`${prefijo} editado`);
    const alta: Campo[] = [{ texto: 'Nombre', valor: nombre }];
    if (relacion) alta.push({ relacion: relacion.etiqueta, valor: await relacion.crear(api) });
    return { alta, titulo: nombre, edicion: [{ texto: 'Nombre', valor: editado }], tituloEditado: editado };
  };

const nombreDe = (r: ConId) => String(r.Nombre);

export const CASOS_ESCRITURA: CasoEscritura[] = [
  {
    set: 'ModelosVehiculo',
    preparar: async ({ api }) => {
      const version = unico('Modelo');
      const editada = unico('Modelo editado');
      return {
        alta: [
          { texto: 'Versión', valor: version },
          { relacion: 'Grupo modelo', valor: nombreDe(await crearGrupoModelo(api)) },
        ],
        titulo: version,
        edicion: [{ texto: 'Versión', valor: editada }],
        tituloEditado: editada,
      };
    },
  },
  { set: 'CategoriasMarca', preparar: conPadre('Categoria') },
  {
    set: 'Repuestos',
    preparar: async ({ api }) => {
      const cod = codigo('REP');
      const editado = codigo('REP-ED');
      return {
        alta: [
          { texto: 'Código identificador', valor: cod },
          { relacion: 'Marca', valor: nombreDe(await crearMarca(api)) },
          { relacion: 'Objetivo de mantenimiento', tipo: 'Pieza', valor: nombreDe(await crearPieza(api)) },
        ],
        titulo: cod,
        edicion: [{ texto: 'Código identificador', valor: editado }],
        tituloEditado: editado,
      };
    },
  },
  {
    set: 'KitsRepuestos',
    preparar: async ({ api }) => {
      const nombre = unico('Kit');
      const editado = unico('Kit editado');
      return {
        alta: [
          { texto: 'Nombre', valor: nombre },
          { texto: 'Descripción', valor: 'Kit de service' },
          { relacion: 'Marca', valor: nombreDe(await crearMarca(api)) },
        ],
        titulo: nombre,
        edicion: [{ texto: 'Nombre', valor: editado }],
        tituloEditado: editado,
      };
    },
  },
  {
    set: 'Piezas',
    preparar: async () => {
      const nombre = unico('Pieza');
      const editado = unico('Pieza editada');
      return {
        alta: [
          { texto: 'Nombre', valor: nombre },
          { texto: 'Descripción', valor: 'Pieza de prueba' },
        ],
        titulo: nombre,
        edicion: [
          { texto: 'Nombre', valor: editado },
          { texto: 'Descripción', valor: 'Pieza editada' },
        ],
        tituloEditado: editado,
      };
    },
  },
  {
    set: 'Aceites',
    preparar: async () => {
      const nombre = unico('Aceite');
      const editado = unico('Aceite editado');
      return {
        alta: [
          { texto: 'Nombre', valor: nombre },
          { texto: 'Descripción', valor: 'Aceite sintético' },
          { texto: 'Viscosidad SAE baja temperatura', valor: '5' },
          { texto: 'Viscosidad SAE alta temperatura', valor: '30' },
        ],
        titulo: nombre,
        edicion: [
          { texto: 'Nombre', valor: editado },
          { texto: 'Viscosidad SAE alta temperatura', valor: '40' },
        ],
        tituloEditado: editado,
      };
    },
  },
  {
    set: 'Fluidos',
    preparar: async () => {
      const nombre = unico('Fluido');
      const editado = unico('Fluido editado');
      return {
        alta: [
          { texto: 'Nombre', valor: nombre },
          { texto: 'Descripción', valor: 'Líquido de frenos' },
        ],
        titulo: nombre,
        edicion: [{ texto: 'Nombre', valor: editado }],
        tituloEditado: editado,
      };
    },
  },
  {
    set: 'Neumaticos',
    preparar: async ({ api }) => {
      const modelo = unico('Neumatico');
      const editado = unico('Neumatico editado');
      return {
        alta: [
          { texto: 'Modelo', valor: modelo },
          { opcion: 'Tipo', valor: 'Camión ligero' },
          { opcion: 'Construcción carcasa', valor: 'Radial' },
          { texto: 'Relación ancho alto', valor: '55' },
          { texto: 'Diámetro de llanta', valor: '16' },
          { texto: 'Anchura seccional nominal', valor: '205' },
          { texto: 'Índice carga', valor: '94' },
          { texto: 'Índice velocidad', valor: 'V' },
          { relacion: 'Marca', valor: nombreDe(await crearMarca(api)) },
        ],
        titulo: modelo,
        edicion: [
          { texto: 'Modelo', valor: editado },
          { opcion: 'Construcción carcasa', valor: 'Diagonal' },
          // Un entero con separador de miles: se escribe y se muestra con el formato es-AR.
          { texto: 'Índice carga', valor: '1.250' },
        ],
        tituloEditado: editado,
      };
    },
  },
  {
    set: 'PresionesNeumatico',
    // Con un neumatico propio: el listado de presiones se prueba buscando por el neumatico del dataset base.
    preparar: async ({ api }) => ({
      alta: [
        { texto: 'Ruedas delanteras', valor: '32,5' },
        { texto: 'Ruedas traseras', valor: '30' },
        { interruptor: 'Vehículo cargado' },
        { relacion: 'Neumático', valor: await crearNeumatico(api) },
      ],
      titulo: '32,5, 30',
      edicion: [{ texto: 'Ruedas traseras', valor: '31,25' }],
      tituloEditado: '32,5, 31,25',
    }),
  },
  {
    set: 'FuentesEnergia',
    preparar: conPadre('Fuente', {
      etiqueta: 'Tipo fuente energía',
      crear: (api) => conNombre(api, 'TiposFuenteEnergia', 'Tipo fuente'),
    }),
  },
  {
    set: 'EntidadesReparadoras',
    preparar: conPadre('Taller', {
      etiqueta: 'Tipo entidad reparadora',
      crear: (api) => conNombre(api, 'TiposEntidadReparadora', 'Tipo taller'),
    }),
  },
  { set: 'Reparadores', preparar: persona('Reparador') },
  { set: 'Usuarios', preparar: persona('Persona') },
  {
    set: 'Direcciones',
    preparar: async ({ api }) => {
      const calle = unico('Calle');
      const editada = unico('Calle editada');
      return {
        alta: [
          { texto: 'Calle', valor: calle },
          // Numero de calle: sin separador de miles (CAMPOS_SIN_MILES del front).
          { texto: 'Número', valor: '1234' },
          { relacion: 'Localidad', valor: await conNombre(api, 'Localidades', 'Localidad') },
        ],
        titulo: `${calle}, 1234`,
        edicion: [
          { texto: 'Calle', valor: editada },
          { texto: 'Número', valor: '4321' },
        ],
        tituloEditado: `${editada}, 4321`,
      };
    },
  },
  { set: 'Paises', preparar: conPadre('Pais') },
  {
    set: 'Provincias',
    preparar: conPadre('Provincia', { etiqueta: 'País', crear: (api) => conNombre(api, 'Paises', 'Pais') }),
  },
  {
    set: 'Partidos',
    preparar: conPadre('Partido', {
      etiqueta: 'Provincia',
      crear: (api) => conNombre(api, 'Provincias', 'Provincia'),
    }),
  },
  {
    set: 'Localidades',
    preparar: async ({ api }) => {
      const nombre = unico('Localidad');
      const editada = unico('Localidad editada');
      return {
        alta: [
          { texto: 'Nombre', valor: nombre },
          { texto: 'CPA', valor: 'B1636ABC' },
          { relacion: 'Partido', valor: await conNombre(api, 'Partidos', 'Partido') },
        ],
        titulo: nombre,
        edicion: [
          { texto: 'Nombre', valor: editada },
          { texto: 'CPA', valor: '1636' },
        ],
        tituloEditado: editada,
      };
    },
  },
  { set: 'TiposDocumento', preparar: catalogo('Tipo documento') },
  { set: 'TiposEntidadReparadora', preparar: catalogo('Tipo taller') },
  { set: 'TiposFuenteEnergia', preparar: catalogo('Tipo fuente') },
  { set: 'TiposTelefono', preparar: catalogo('Tipo telefono') },
];
