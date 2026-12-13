// Lo que la coordinación necesita ver y simular: qué espera su decisión, qué pasaría con los topes si mueve el
// reparto o entra un aporte, y qué hace falta para que una convocatoria quepa en su rubro.
// Funciones puras sobre la vista: no escriben nada; los cambios pasan por flujos.ts y demo.ts.

import { BANDS, isBlocked, KEYS, money, RUBRO_IDS, RUBRO_NAMES, sobreTope, topes, type KeyId, type RubroId } from "@/lib/llaves";
import type { ConvocatoriaVista, NecesidadVista, Pago, Vista } from "@/lib/vista";

export type Pcts = Record<RubroId, number>;

const lower = (id: RubroId) => RUBRO_NAMES[id].toLowerCase();

/** "a", "a y b", "a, b y c" */
export function joinY(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`;
}

export const sumPcts = (pcts: Pcts) => RUBRO_IDS.reduce((total, id) => total + (pcts[id] ?? 0), 0);

export const samePcts = (a: Pcts, b: Pcts) => RUBRO_IDS.every((id) => a[id] === b[id]);

/* ---------- Lo que espera una decisión ---------- */

/** Pagos que una regla frenó y que todavía nadie decide. */
export const porDecidir = (view: Vista): Pago[] =>
  view.pagos.filter((pago) => pago.phase === "frenada" && !pago.rejected && !pago.entrega.decision);

/** Pagos que una persona ya decidió, el más reciente arriba. */
export const decididos = (view: Vista): Pago[] =>
  view.pagos
    .filter((pago) => pago.entrega.decision)
    .sort((a, b) => (b.entrega.decision?.date ?? "").localeCompare(a.entrega.decision?.date ?? ""));

/** Necesidades con algo sin cubrir y sin convocatoria abierta: nadie las está comprando. Prioridad alta primero. */
export const sinComprador = (view: Vista): NecesidadVista[] =>
  view.necesidades
    .filter((necesidad) => necesidad.pending > 0 && necesidad.open === 0)
    .sort((a, b) => (a.priority === b.priority ? b.pending / b.qty - a.pending / a.qty : a.priority === "alta" ? -1 : 1));

/** El estado de un pago con las mismas palabras que la página pública de pagos (?estado=). */
export type Estado = "frenada" | "espera" | "pagada" | "rechazada";
export const estadoOf = (pago: Pago): Estado => (pago.rejected ? "rechazada" : pago.phase);

/* ---------- Decidir un pago ---------- */

/** El proveedor de un pago, sin el punto final de "S.A.S." para que no quede doble al cerrar la frase. */
const vendor = (pago: Pago) => (pago.provider?.name ?? "el proveedor").replace(/\.$/, "");

const keyName = (id: KeyId) => KEYS.find((key) => key.id === id)?.name ?? id;

/** Qué pasa si se libera o se rechaza un pago, dicho antes de hacerlo. */
export function consecuencia(pago: Pago, outcome: "liberado" | "rechazado"): string {
  if (outcome === "rechazado") {
    return `No se paga y sus ${money(pago.entrega.amount)} vuelven a ${lower(pago.asignacion.rubro)}.`;
  }
  const frenadas = KEYS.filter((key) => pago.keys[key.id].state === "frenada").map((key) => key.name);
  const faltan = KEYS.filter((key) => pago.keys[key.id].state === "espera").map((key) => key.id);
  const gira = `Gira la llave de ${joinY(frenadas)}`;
  if (faltan.length === 0) return `${gira} y el pago se gira hoy: ${money(pago.entrega.amount)} a ${vendor(pago)}.`;
  const espera = joinY(faltan.map(keyName));
  return `${gira}. El pago sigue esperando la llave de ${espera}${faltan.includes("recibido") ? ": se gira cuando la junta confirme" : ""}.`;
}

/** El mensaje de después, con el mismo verbo del botón. */
export function resultado(pago: Pago, outcome: "liberado" | "rechazado"): string {
  const folio = pago.entrega.folio;
  if (outcome === "rechazado") return `Rechazaste ${folio}: sus ${money(pago.entrega.amount)} vuelven a ${lower(pago.asignacion.rubro)}.`;
  const faltan = KEYS.filter((key) => pago.keys[key.id].state === "espera");
  if (faltan.length === 0) return `Liberaste ${folio}: se giró hoy, ${money(pago.entrega.amount)} a ${vendor(pago)}.`;
  return `Liberaste ${folio}: ahora espera la llave de ${joinY(faltan.map((key) => key.name))}${
    faltan.some((key) => key.id === "recibido") ? " y se gira cuando la junta confirme" : ""
  }.`;
}

/* ---------- Simular topes ---------- */

export interface RubroSim {
  id: RubroId;
  name: string;
  assigned: number;
  pct: number;
  before: { pct: number; tope: number; free: number; blocked: boolean; over: number };
  after: { pct: number; tope: number; free: number; blocked: boolean; over: number };
}

/** Los topes de cada rubro hoy y con otro reparto y/o plata nueva en la caja. */
export function simular(view: Vista, { pcts = view.pcts, extra = 0 }: { pcts?: Pcts; extra?: number } = {}): RubroSim[] {
  const total = view.totales.comprometido + extra;
  const tope = topes(total, pcts, view.rubros);
  return view.rubros.map((rubro) => ({
    id: rubro.id,
    name: rubro.name,
    assigned: rubro.assigned,
    pct: pcts[rubro.id],
    before: { pct: rubro.pct, tope: rubro.tope, free: rubro.free, blocked: rubro.blocked, over: rubro.over },
    after: {
      pct: pcts[rubro.id],
      tope: tope[rubro.id],
      free: Math.max(tope[rubro.id] - rubro.assigned, 0),
      blocked: isBlocked(tope[rubro.id], rubro.assigned),
      over: sobreTope(total, pcts, rubro),
    },
  }));
}

/* ---------- Convocatorias y cupo ---------- */

export interface ConvocatoriaCupo {
  convocatoria: ConvocatoriaVista;
  rubro: RubroId;
  /** Lo que costaría al precio de referencia, en millones. */
  cost: number;
  before: { free: number; fits: boolean };
  after: { free: number; fits: boolean };
}

const fitsIn = (free: number, blocked: boolean, cost: number) => !blocked && free >= cost;

/** Cada convocatoria abierta: si su rubro tiene plata libre para pagarla, hoy y con la simulación. */
export function convocatoriasConCupo(view: Vista, sim: RubroSim[] = simular(view)): ConvocatoriaCupo[] {
  return view.convocatorias.flatMap((convocatoria) => {
    const rubro = convocatoria.rubro;
    const row = sim.find((item) => item.id === rubro);
    if (convocatoria.status !== "abierta" || !rubro || !row) return [];
    return [
      {
        convocatoria,
        rubro,
        cost: convocatoria.estimate,
        before: { free: row.before.free, fits: fitsIn(row.before.free, row.before.blocked, convocatoria.estimate) },
        after: { free: row.after.free, fits: fitsIn(row.after.free, row.after.blocked, convocatoria.estimate) },
      },
    ];
  });
}

/** Las convocatorias abiertas que hoy no caben en su rubro. */
export const sinCupo = (view: Vista) => convocatoriasConCupo(view).filter((item) => !item.before.fits);

const fitsWith = (view: Vista, rubro: RubroId, cost: number, change: { pcts?: Pcts; extra?: number }) => {
  const row = simular(view, change).find((item) => item.id === rubro);
  return row ? fitsIn(row.after.free, row.after.blocked, cost) : false;
};

/**
 * El reparto más cercano al de hoy en el que una compra cabe en su rubro: sube ese rubro de a un punto y cada punto
 * sale del rubro que más plata libre tiene en ese momento. Null si no hay de dónde sacar.
 */
export function repartoPara(view: Vista, rubro: RubroId, cost: number, from: Pcts = view.pcts): Pcts | null {
  const draft = { ...from };
  const total = view.totales.comprometido;
  for (let step = 0; step <= 100; step++) {
    const sim = simular(view, { pcts: draft });
    const row = sim.find((item) => item.id === rubro);
    if (row && fitsIn(row.after.free, row.after.blocked, cost)) return draft;
    const donor = sim.filter((item) => item.id !== rubro && draft[item.id] > 0).sort((a, b) => b.after.free - a.after.free)[0];
    // Un punto vale el 1 % de la caja: si nadie tiene eso libre, mover más puntos solo bloquea a otro rubro.
    if (!donor || donor.after.free < total / 100) return null;
    draft[donor.id] -= 1;
    draft[rubro] += 1;
  }
  return null;
}

/** El aporte mínimo, en millones, para que una compra quepa en su rubro con el reparto de hoy. */
export function aportePara(view: Vista, rubro: RubroId, cost: number): number | null {
  if (fitsWith(view, rubro, cost, {})) return 0;
  let high = Math.max(view.totales.comprometido, 1);
  while (!fitsWith(view, rubro, cost, { extra: high })) {
    high *= 2;
    if (high > view.totales.comprometido * 64) return null;
  }
  let low = 0;
  for (let round = 0; round < 40; round++) {
    const mid = (low + high) / 2;
    if (fitsWith(view, rubro, cost, { extra: mid })) high = mid;
    else low = mid;
  }
  return Math.ceil(high);
}

/** Los rubros que pierden o ganan puntos entre dos repartos. */
export function diferencias(antes: Pcts, despues: Pcts) {
  const changed = RUBRO_IDS.filter((id) => antes[id] !== despues[id]);
  return {
    up: changed.filter((id) => despues[id] > antes[id]),
    down: changed.filter((id) => despues[id] < antes[id]),
  };
}

/** "Subió albergue de 22 % a 28 % y bajó agua potable de 26 % a 23 %": la línea de la bitácora. */
export function describirCambio(antes: Pcts, despues: Pcts): string {
  const { up, down } = diferencias(antes, despues);
  const part = (ids: RubroId[]) => joinY(ids.map((id) => `${lower(id)} de ${antes[id]} % a ${despues[id]} %`));
  return [up.length ? `Subió ${part(up)}` : "", down.length ? `${up.length ? "bajó" : "Bajó"} ${part(down)}` : ""].filter(Boolean).join(" y ");
}

/** Lleva un reparto a enteros que suman 100, por el método del mayor residuo. */
export function aCien(reparto: Record<RubroId, number>): Pcts {
  const total = RUBRO_IDS.reduce((sum, id) => sum + Math.max(reparto[id] ?? 0, 0), 0);
  if (total <= 0) return Object.fromEntries(RUBRO_IDS.map((id) => [id, 20])) as Pcts;
  const exact = RUBRO_IDS.map((id) => ({ id, value: (Math.max(reparto[id] ?? 0, 0) / total) * 100 }));
  const out = Object.fromEntries(exact.map((item) => [item.id, Math.floor(item.value)])) as Pcts;
  let left = 100 - sumPcts(out);
  for (const item of [...exact].sort((a, b) => (b.value % 1) - (a.value % 1))) {
    if (left <= 0) break;
    out[item.id] += 1;
    left -= 1;
  }
  return out;
}

/* ---------- La regla del tiempo ---------- */

/** La franja de la regla del tiempo en la que cae un día de la emergencia. */
export const bandaDe = (day: number) => Math.max(
  BANDS.findIndex((band) => day <= band.to),
  0,
);

/* ---------- Bitácora ---------- */

/** Día local de una línea de la bitácora, para agruparlas: 2026-12-09. */
export function dayKey(at: string): string {
  const date = new Date(at);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 3:20 p. m. */
export const hora = (at: string) =>
  new Date(at).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }).replace(/[\u00a0\u202f]/g, " ");

/** Para buscar sin tildes ni mayúsculas. */
export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** El color de una línea de la bitácora, por lo que dice: giró o se liberó, se frenó, o nada de eso. */
export function toneOfLog(what: string): "ok" | "alerta" | "neutral" {
  if (/^(Giró|Liberó|Confirmó)/.test(what) || /giró la llave/.test(what)) return "ok";
  if (/^Fren/.test(what) || /quedó frenad|la frenó/.test(what)) return "alerta";
  return "neutral";
}

/** Que «22 %» o «$120 M» no se partan al final de una línea. */
export const nbsp = (text: string) => text.replace(/(\d) (%|M\b)/g, "$1 $2");
