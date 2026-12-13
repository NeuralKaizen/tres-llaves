// Tipos de los datos de una emergencia. Montos en millones de pesos; precios unitarios en pesos.

import type { KeyId, KeyStatus, RubroId } from "@/lib/llaves";

export type EmergenciaId = "terremoto-2026" | "mojana-2026" | "atrato-2025";

export type ActorKind = "Público" | "Cooperación" | "ONG" | "Privado" | "Personas";

/** Quien pone plata en la caja de una emergencia y, casi siempre, también compra. */
export interface Actor {
  id: string;
  name: string;
  kind: ActorKind;
}

/** Plata comprometida por un actor, con el documento que la respalda. */
export interface Aporte {
  id: string;
  actor: string;
  amount: number;
  backing: string;
  date: string;
  /** Si otro actor ejecuta esta plata (las donaciones de personas, por ejemplo). */
  via?: string;
  note?: string;
}

export interface Municipio {
  id: string;
  name: string;
  department: string;
  /** Familias en el registro único de damnificados. */
  families: number;
  /** Dónde queda, [longitud, latitud]: el centro del municipio según el censo del DANE (2018). */
  coords?: [number, number];
}

/** Lo que el territorio dice que le falta, según la evaluación de daños de la alcaldía. */
export interface Necesidad {
  id: string;
  municipio: string;
  rubro: RubroId;
  qty: number;
  unit: string;
  families: number;
  source: string;
  date: string;
  priority: "alta" | "media";
}

/** Quien compra publica lo que necesita comprar y los proveedores se postulan. */
export interface Convocatoria {
  id: string;
  necesidad: string;
  buyer: string;
  item: string;
  unit: string;
  qty: number;
  /** Precio de referencia por unidad, en pesos: la mediana de facturas y de SECOP. */
  refPrice: number;
  opened: string;
  closes: string;
  status: "abierta" | "asignada";
}

/** La postulación de un proveedor a una convocatoria. */
export interface Oferta {
  id: string;
  convocatoria: string;
  provider: string;
  unitPrice: number;
  qty: number;
  /** Días que tarda en entregar. */
  days: number;
  date: string;
}

export interface Invoice {
  number: string;
  cufe: string;
  date: string;
  /** Total facturado, en millones. */
  total: number;
  unitPrice: number;
}

/** Lo que decidió una persona sobre un pago frenado. */
export interface Decision {
  outcome: "liberado" | "rechazado";
  by: string;
  date: string;
  note: string;
}

/** Cada asignación se paga por entregas; cada entrega se gira cuando giran sus tres llaves. */
export interface Entrega {
  id: string;
  /** Identificador común del pago, el mismo para todos los actores y para SECOP. */
  folio: string;
  n: number;
  qty: number;
  /** Lo asignado a esta entrega: cantidad por el precio pactado, en millones. */
  amount: number;
  /** Código que llega por SMS a quien recibe. */
  code?: string;
  keys: Record<KeyId, KeyStatus>;
  invoice?: Invoice;
  received?: { date: string; qty: number; by: string };
  paid?: string;
  decision?: Decision;
}

export interface Asignacion {
  id: string;
  title: string;
  buyer: string;
  municipio: string;
  rubro: RubroId;
  necesidad: string;
  convocatoria?: string;
  provider: string;
  item: string;
  unit: string;
  unitPrice: number;
  /** Cuándo quien compra aprobó la asignación. */
  date: string;
  /** Quién eligió la oferta. No puede ser quien firme el cupo. Solo en las asignaciones hechas en la demo. */
  assignedBy?: string;
  /** Si la oferta se asignó con justificación: las razones por las que la pidió la mesa y lo que escribió quien asignó. */
  justificacion?: { razones: string[]; motivo: string };
  entregas: Entrega[];
}

export interface LogEntry {
  at: string;
  who: string;
  what: string;
}

export interface Emergencia {
  id: EmergenciaId;
  /** Código corto para los folios: TER, MOJ, ATR. */
  code: string;
  name: string;
  kind: "Sismo" | "Inundación";
  status: "activa" | "cerrada";
  start: string;
  end?: string;
  place: string;
  summary: string;
  /** El acto que la declara. */
  legal: string;
  photo: string;
  /** Porcentaje de la caja para cada rubro: lo fija la coordinación. */
  pcts: Record<RubroId, number>;
  /** Si los porcentajes de arranque se sugirieron a partir de una emergencia anterior. */
  suggestedFrom?: EmergenciaId;
  aportes: Aporte[];
  municipios: Municipio[];
  necesidades: Necesidad[];
  convocatorias: Convocatoria[];
  ofertas: Oferta[];
  asignaciones: Asignacion[];
  log: LogEntry[];
}
