// Tipos de los datos públicos: lo crudo que llega de Croma y la foto armada que leen las páginas.
// Los montos van en pesos enteros (no en millones, a diferencia de la demo de las tres llaves).

/* ---------- Crudo: lo que guarda `pnpm publico` en data/publico/crudo ---------- */

export interface Funding {
  nacional: number;
  participaciones: number;
  regalias: number;
  propios: number;
  credito: number;
  otros: number;
}

/** Un contrato de SECOP con solo los campos que usamos. */
export interface RawContract {
  id: string;
  platform: string | null;
  entity: string | null;
  entityNit: string | null;
  entityOrder: string | null;
  entityDepartment: string | null;
  entityCity: string | null;
  /** SECOP II: "Colombia, Departamento, Municipio" del lugar de ejecución. */
  location: string | null;
  /** SECOP I: municipio (o municipios) de ejecución. */
  executionLocations: string | null;
  provider: string | null;
  providerDocument: string | null;
  providerDocumentType: string | null;
  object: string | null;
  modality: string | null;
  justification: string | null;
  contractType: string | null;
  status: string | null;
  value: number;
  valueWithAdditions: number | null;
  /** Solo SECOP II lo reporta. */
  paid: number | null;
  invoiced: number | null;
  signDate: string | null;
  url: string | null;
  /** De dónde sale la plata. Solo SECOP II. */
  funding: Funding | null;
  /** Con qué búsquedas apareció ("terremoto", "sismo", "urgencia manifiesta"). */
  hits: string[];
}

export interface RawContracts {
  source: string;
  obtained: string;
  queries: { query: string; from: string | null; to: string | null }[];
  contracts: RawContract[];
}

/** Un municipio del censo 2018 con su pobreza multidimensional. */
export interface RawMunicipality {
  code: string;
  name: string;
  departmentCode: string;
  department: string;
  lat: number;
  lng: number;
  areaKm2: number | null;
  population: number;
  households: number;
  dwellings: number;
  noWater: number;
  noElectricity: number;
  ipm: number | null;
  ipmUrban: number | null;
  ipmRural: number | null;
}

export interface RawMunicipalities {
  source: string;
  obtained: string;
  municipalities: RawMunicipality[];
}

/* ---------- La foto: lo que sirven las rutas /api/publico ---------- */

/**
 * "sismo": el contrato dice que es por el terremoto.
 * "urgencia": se firmó por urgencia manifiesta pero no dice para qué emergencia.
 */
export type Clase = "sismo" | "urgencia";

export interface Fuente {
  nombre: string;
  detalle: string;
  url?: string;
}

export interface Suma {
  contratos: number;
  /** Pesos. */
  valor: number;
}

export interface Resumen extends Suma {
  /** Los firmados en los 16 departamentos de la declaratoria. */
  enZona: Suma;
  /** Contratación directa: sin competencia entre oferentes. */
  directos: Suma;
  /** Directos justificados por urgencia manifiesta. */
  urgenciaManifiesta: Suma;
  /** Contratos de SECOP II, que son los que reportan cuánto se ha pagado. */
  conPagoReportado: Suma & { pagado: number };
  entidades: number;
  proveedores: number;
  municipios: number;
  /** Contratos cuyo municipio de ejecución SECOP no define. */
  sinMunicipio: Suma;
  /** Por urgencia manifiesta y sin mencionar el sismo: puede ser otra emergencia. Aparte, no se suma. */
  urgenciaSinMencion: Suma;
  /** De dónde sale la plata, solo en los contratos de SECOP II que lo reportan. */
  origen: Funding & { contratos: number };
}

export interface Proveedor {
  nombre: string;
  documento: string | null;
  contratos: number;
  valor: number;
  municipios: number;
}

export interface Municipio extends Suma {
  /** DIVIPOLA. */
  codigo: string;
  nombre: string;
  departamento: string;
  departamentoCodigo: string;
  lat: number;
  lng: number;
  poblacion: number;
  hogares: number;
  viviendas: number;
  viviendasSinAgua: number;
  /** Pobreza multidimensional 2018, en porcentaje. */
  ipm: number | null;
  ipmRural: number | null;
  /** El departamento está en la declaratoria de emergencia económica. */
  enZona: boolean;
  /** Departamento señalado por la UNGRD entre los más afectados. */
  masAfectado: boolean;
  epicentro: boolean;
  /** Pesos por habitante (censo 2018). */
  valorPorHabitante: number;
  directos: Suma;
  /** Lo que SECOP II reporta pagado en los contratos del municipio. */
  pagadoReportado: number;
  entidades: number;
  proveedorPrincipal: Proveedor | null;
}

export interface Departamento extends Suma {
  codigo: string;
  nombre: string;
  enZona: boolean;
  masAfectado: boolean;
  municipios: number;
  municipiosConContratos: number;
  poblacion: number;
  directos: Suma;
}

export interface Contrato {
  id: string;
  clase: Clase;
  municipio: string | null;
  departamento: string | null;
  departamentoCodigo: string | null;
  entidad: string;
  proveedor: string;
  documentoProveedor: string | null;
  objeto: string;
  valor: number;
  pagado: number | null;
  fecha: string;
  modalidad: string;
  directo: boolean;
  urgencia: boolean;
  plataforma: "SECOP I" | "SECOP II";
  url: string | null;
}

export interface Semana extends Suma {
  /** Lunes de la semana, AAAA-MM-DD. */
  semana: string;
}

export interface Foto {
  version: 1;
  generado: string;
  /** Fecha de firma del contrato más reciente. */
  corte: string;
  desde: string;
  definicion: string;
  fuentes: Fuente[];
  resumen: Resumen;
  departamentos: Departamento[];
  municipios: Municipio[];
  proveedores: Proveedor[];
  semanas: Semana[];
  contratos: Contrato[];
}
