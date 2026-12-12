// La base de precios de referencia: la mediana y el techo de cada producto por departamento, armada con órdenes
// de compra de la Tienda Virtual del Estado, listas de gobernaciones y la UNGRD (precios de 2026, sin flete).
// Vive en ClickHouse; aquí va una copia local idéntica para que nada dependa de la red. Funciones puras.

import type { Check, KeyState } from "@/lib/llaves";

import copia from "./precios-base.json";

export interface PrecioRef {
  producto: string;
  unidad: string;
  depto: string;
  /** La mediana, en pesos. */
  precio: number;
  /** El techo: por encima de esto el precio se frena. */
  techo: number;
  /** Si sale de observaciones del departamento; si no, es una estimación. */
  real: boolean;
  /** Cuántas observaciones la respaldan. */
  n: number;
  fecha: string;
  fuente: string;
  url: string;
}

export const BASE_LOCAL: PrecioRef[] = copia as PrecioRef[];

/** Hasta dónde un precio pasa sin preguntas: la mediana más 10 %. De ahí al techo, pide justificación. */
export const TOLERANCIA_VERDE = 0.1;

/** Cuando la base no trae techo, o solo hay dato nacional: 30 % sobre la mediana. */
const TECHO_POR_DEFECTO = 1.3;

const norm = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

export interface Referencia extends PrecioRef {
  /** De dónde es el dato: "Chocó", "nacional (sin dato de Chocó)". */
  alcance: string;
}

/** La referencia de un producto en un departamento; si no hay dato local, la nacional. */
export function referencia(base: PrecioRef[], producto: string, depto: string): Referencia | null {
  const rows = base.filter((row) => norm(row.producto) === norm(producto));
  if (rows.length === 0) return null;
  const local = rows.find((row) => norm(row.depto) === norm(depto));
  if (local) {
    return { ...local, techo: local.techo || Math.round(local.precio * TECHO_POR_DEFECTO), alcance: local.real === false ? `estimada para ${depto}` : depto };
  }
  const nacional = rows.find((row) => norm(row.depto) === "nacional");
  if (nacional) return { ...nacional, techo: nacional.techo || Math.round(nacional.precio * TECHO_POR_DEFECTO), alcance: `nacional, sin dato de ${depto}` };
  const prices = rows.map((row) => row.precio).sort((a, b) => a - b);
  const precio = prices[Math.floor(prices.length / 2)];
  return { ...rows[0], depto: "Nacional", precio, techo: Math.round(precio * TECHO_POR_DEFECTO), real: false, alcance: `mediana de la base, sin dato de ${depto}` };
}

export type Semaforo = "verde" | "amarillo" | "rojo";

/** Verde hasta la mediana más 10 %, amarillo hasta el techo, rojo por encima del techo. */
export function semaforo(ref: Pick<PrecioRef, "precio" | "techo">, unitPrice: number): { nivel: Semaforo; diff: number } {
  const diff = unitPrice / ref.precio - 1;
  if (unitPrice > ref.techo) return { nivel: "rojo", diff };
  if (diff > TOLERANCIA_VERDE) return { nivel: "amarillo", diff };
  return { nivel: "verde", diff };
}

/** Verde gira, amarillo espera la justificación de una persona, rojo frena. */
export const ESTADO_DE: Record<Semaforo, KeyState> = { verde: "girada", amarillo: "espera", rojo: "frenada" };

/* ---------- Lo que compra la emergencia frente a la base ---------- */

// Cómo se llama en la base cada cosa que compran las emergencias de la demo. Lo que no está aquí (kits de agua,
// carpas, botiquines) todavía no tiene observaciones suficientes: usa el precio de referencia de su convocatoria.
const EN_LA_BASE: Record<string, string> = {
  "mercado familiar": "Kit de mercado / alimentario familiar",
  "kit de aseo": "Kit de aseo familiar (composición UNGRD)",
  colchoneta: "Colchoneta",
  cobija: "Cobija / frazada",
  "tanque de agua 500 l": "Tanque de agua 500 L",
};

/** La referencia de la base para un ítem de una convocatoria o asignación, si la base lo cubre. */
export function referenciaDeItem(base: PrecioRef[], item: string, depto: string): Referencia | null {
  return referencia(base, EN_LA_BASE[norm(item)] ?? item, depto);
}

export type OrigenBase = "clickhouse" | "local";

export const FUENTE_BASE: Record<OrigenBase, string> = {
  clickhouse: "Base de precios en ClickHouse",
  local: "Base de precios (copia local)",
};

const pesos = (value: number) => `$${Math.round(value).toLocaleString("es-CO")}`;
const pct = (value: number) => `${Math.round(Math.abs(value) * 100)} %`;

/** El precio de referencia que usa una convocatoria: el de la base si la cubre; si no, el que se escribió al publicarla. */
export interface RefConvocatoria {
  price: number;
  /** A partir de aquí el precio se frena. */
  techo: number;
  /** Cuánto sobre la referencia empieza la zona roja: 0,2 es 20 %. */
  tolerance: number;
  /** Cuánto sobre la referencia pasa sin justificación. */
  green: number;
  origen: "base" | "convocatoria";
  /** De dónde sale, en una frase corta: para mostrar junto al precio. */
  nota: string;
  url?: string;
}

export function refConvocatoria(base: PrecioRef[], item: string, depto: string, escrito: number, toleranciaEscrito: number): RefConvocatoria {
  const ref = referenciaDeItem(base, item, depto);
  if (!ref) {
    return {
      price: escrito,
      techo: escrito * (1 + toleranciaEscrito),
      tolerance: toleranciaEscrito,
      green: toleranciaEscrito,
      origen: "convocatoria",
      nota: "La base de precios aún no cubre este producto: la referencia es el precio que escribió quien compra, y asignar pide justificación",
    };
  }
  return {
    price: ref.precio,
    techo: ref.techo,
    tolerance: ref.techo / ref.precio - 1,
    green: TOLERANCIA_VERDE,
    origen: "base",
    nota: `Mediana ${ref.alcance}, de ${ref.n} ${ref.n === 1 ? "observación" : "observaciones"}: ${ref.fuente}`,
    url: ref.url || undefined,
  };
}

/** La revisión del precio de una oferta o de una factura contra la referencia: el semáforo, en palabras. */
export function revisarPrecio(unitPrice: number, ref: RefConvocatoria, origen: OrigenBase): Check {
  const diff = unitPrice / ref.price - 1;
  const source = ref.origen === "base" ? FUENTE_BASE[origen] : "Facturas y SECOP";
  if (unitPrice > ref.techo) {
    return {
      text: `Cobra ${pesos(unitPrice)} por unidad: ${pct(diff)} más que la referencia de ${pesos(ref.price)}, por encima del techo de ${pesos(ref.techo)}`,
      source,
      state: "frenada",
    };
  }
  if (diff > ref.green) {
    return {
      text: `${pesos(unitPrice)} por unidad: ${pct(diff)} sobre la referencia de ${pesos(ref.price)}. Cabe bajo el techo, pero pide justificación`,
      source,
      state: "espera",
    };
  }
  // Sin base de precios para este producto, la única referencia es el precio que escribió quien compra: no es
  // independiente, así que un precio que "cuadra" con ella no pasa en verde. Se puede asignar con razón escrita.
  if (ref.origen === "convocatoria") {
    return {
      text: `${pesos(unitPrice)} por unidad. La base de precios no cubre este producto y la única referencia (${pesos(ref.price)}) la escribió quien compra: pide justificación`,
      source: "Sin referencia independiente",
      state: "espera",
    };
  }
  return {
    text:
      Math.abs(diff) < 0.01
        ? `${pesos(unitPrice)} por unidad, igual al precio de referencia`
        : `${pesos(unitPrice)} por unidad, ${pct(diff)} ${diff > 0 ? "sobre" : "por debajo de"} la referencia`,
    source,
    state: "girada",
  };
}
