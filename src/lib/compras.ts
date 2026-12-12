// Lo que ve quien compra: su plata, sus pagos, sus convocatorias y lo que podría comprar. Funciones puras que
// derivan de la vista; no guardan nada. Montos en millones; precios unitarios en pesos.

import { EMERGENCIAS } from "@/lib/datos";
import { money, number, type Check, type RubroId } from "@/lib/llaves";
import { referenciaDeItem } from "@/lib/motor/precios";
import { baseActual } from "@/lib/motor/precios-vivos";
import { revisarConvocatoria } from "@/lib/revisiones";
import type { ActorVista, ConvocatoriaVista, NecesidadVista, OfertaVista, Pago, RubroVista, Vista } from "@/lib/vista";

const sum = <T>(items: T[], value: (item: T) => number) => items.reduce((total, item) => total + value(item), 0);

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Quita la razón social para nombrar al proveedor en un botón: "Asignar a Comercializadora Baudó". */
export const shortName = (name: string) => name.replace(/\s+S\.A\.S\.?$/i, "").trim();

/** "1 oferta", "3 ofertas". */
export const plural = (n: number, one: string, many: string) => `${number(n)} ${n === 1 ? one : many}`;

/* ---------- La plata de quien compra ---------- */

export interface Bolsa {
  actor: ActorVista | undefined;
  /** Lo que el actor comprometió de su bolsillo. */
  aportado: number;
  /** Lo que ejecuta: su aporte más lo que otros le confiaron. */
  manages: number;
  assigned: number;
  /** Lo asignado que ya giró con sus tres llaves. */
  paid: number;
  /** Lo asignado que espera una llave. */
  espera: number;
  /** Lo asignado que una regla frenó. */
  frenado: number;
  /** Lo que le queda por asignar. */
  balance: number;
  /** De su saldo, lo que está en convocatorias abiertas (al precio de referencia). */
  enConvocatoria: number;
  /** Lo que le queda sin comprometer en nada. */
  libre: number;
}

export function bolsaDe(view: Vista, actor: string): Bolsa {
  const actorVista = view.actores.find((item) => item.actor.id === actor);
  const live = misPagos(view, actor).filter((pago) => !pago.rejected);
  const balance = actorVista?.balance ?? 0;
  const enConvocatoria = Math.min(
    sum(
      view.convocatorias.filter((item) => item.buyer === actor && item.status === "abierta"),
      (item) => item.estimate,
    ),
    Math.max(balance, 0),
  );
  return {
    actor: actorVista,
    aportado: actorVista?.aportado ?? 0,
    manages: actorVista?.manages ?? 0,
    assigned: actorVista?.assigned ?? 0,
    paid: actorVista?.paid ?? 0,
    espera: sum(
      live.filter((pago) => pago.phase === "espera"),
      (pago) => pago.entrega.amount,
    ),
    frenado: sum(
      live.filter((pago) => pago.phase === "frenada"),
      (pago) => pago.entrega.amount,
    ),
    balance,
    enConvocatoria,
    libre: Math.max(balance - enConvocatoria, 0),
  };
}

/* ---------- Pagos ---------- */

export const misPagos = (view: Vista, actor: string) => view.pagos.filter((pago) => pago.asignacion.buyer === actor);

/** La llave de Cupo espera la firma de quien compra. */
export const esperaFirma = (pago: Pago) => !pago.rejected && pago.keys.cupo.state === "espera";

/** Ya hay cupo y factura: solo falta que la junta confirme con su código. */
export const esperaJunta = (pago: Pago) =>
  !pago.rejected && pago.keys.cupo.state === "girada" && pago.keys.datos.state === "girada" && pago.keys.recibido.state === "espera";

/** Frenado por una regla y sin decisión todavía: lo decide coordinación. */
export const esperaDecision = (pago: Pago) => !pago.rejected && pago.phase === "frenada" && !pago.entrega.decision;

export type Estado = "todos" | "firma" | "espera" | "frenada" | "pagada" | "rechazada";

export const ESTADOS: { id: Estado; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "firma", label: "Esperan tu firma" },
  { id: "espera", label: "En espera" },
  { id: "frenada", label: "Frenados" },
  { id: "pagada", label: "Girados" },
  { id: "rechazada", label: "Rechazados" },
];

export function enEstado(pago: Pago, estado: Estado): boolean {
  if (estado === "todos") return true;
  if (estado === "rechazada") return pago.rejected;
  if (pago.rejected) return false;
  if (estado === "firma") return esperaFirma(pago);
  return pago.phase === estado;
}

export const isEstado = (value: string | null): value is Estado => ESTADOS.some((item) => item.id === value);

/** Antes de firmar: ¿el rubro aguanta este pago? El pago ya cuenta dentro de lo asignado del rubro. */
export function cupoParaFirmar(view: Vista, pago: Pago): Check {
  const rubro = view.rubros.find((item) => item.id === pago.asignacion.rubro);
  if (!rubro) return { text: "No se encontró el rubro de este pago", state: "frenada" };
  const name = rubro.name.toLowerCase();
  return rubro.assigned <= rubro.tope + 0.5
    ? {
        text: `Hay cupo en ${name}: con este pago van ${money(rubro.assigned)} de un tope de ${money(rubro.tope)}`,
        source: "Cupo dinámico",
        state: "girada",
      }
    : {
        text: `${rubro.name} se pasa de su tope de ${money(rubro.tope)}: coordinación tiene que mover el reparto`,
        source: "Cupo dinámico",
        state: "frenada",
      };
}

/** Lo que ya pasó con las otras dos llaves, en una frase cada una. */
export function otrasLlaves(pago: Pago): Check[] {
  const checks: Check[] = [];
  const { datos, recibido } = pago.keys;
  checks.push(
    datos.state === "girada" && pago.entrega.invoice
      ? { text: `La factura ${pago.entrega.invoice.number} es única y su precio pasó la revisión`, source: "DIAN (simulado), facturas y SECOP", state: "girada" }
      : { text: datos.checks.at(-1)?.text ?? "Falta la factura", source: datos.checks.at(-1)?.source, state: datos.state },
  );
  const last = recibido.checks.at(-1);
  checks.push({ text: last?.text ?? "La junta no ha confirmado", source: last?.source, state: recibido.state });
  return checks;
}

/* ---------- Convocatorias y ofertas ---------- */

export const misConvocatorias = (view: Vista, actor: string) => view.convocatorias.filter((item) => item.buyer === actor);

/** El título de una convocatoria: "600 carpas familiares para San José del Palmar". */
export const convocatoriaTitle = (convocatoria: ConvocatoriaVista) =>
  `${number(convocatoria.qty)} ${convocatoria.unit} para ${convocatoria.necesidadVista?.municipioName ?? "el territorio"}`;

/** La más barata que pasa todas las revisiones. Las ofertas ya vienen ordenadas por precio. */
export const mejorOferta = (convocatoria: ConvocatoriaVista): OfertaVista | undefined =>
  convocatoria.ofertas.find((oferta) => oferta.state === "girada");

export const rubroOf = (view: Vista, id: RubroId | undefined): RubroVista | undefined => view.rubros.find((rubro) => rubro.id === id);

/** Lo que se revisa al asignar, además de la oferta: que el rubro tenga cupo y que el saldo alcance. */
export function revisarAsignacion(view: Vista, convocatoria: ConvocatoriaVista, amount: number, balance: number): Check[] {
  const rubro = rubroOf(view, convocatoria.rubro);
  const checks: Check[] = [];
  if (rubro) {
    const name = rubro.name.toLowerCase();
    checks.push(
      rubro.blocked || amount > rubro.free
        ? { text: `${rubro.name} tiene ${money(rubro.free)} libres y esta oferta cuesta ${money(amount)}`, source: "Cupo dinámico", state: "frenada" }
        : { text: `Cabe en el cupo de ${name}: quedan ${money(rubro.free)} libres`, source: "Cupo dinámico", state: "girada" },
    );
  }
  checks.push(
    amount > balance
      ? { text: `Tu saldo es de ${money(Math.max(balance, 0))}: no alcanza`, source: "Aportes", state: "frenada" }
      : { text: `Tu saldo de ${money(balance)} alcanza`, source: "Aportes", state: "girada" },
  );
  return checks;
}

/** Cuánto cupo le falta al rubro para poder asignar esta convocatoria, en millones. 0 si cabe. */
export function faltaCupo(view: Vista, convocatoria: ConvocatoriaVista): number {
  const rubro = rubroOf(view, convocatoria.rubro);
  if (!rubro) return 0;
  const amount = mejorOferta(convocatoria)?.amount ?? convocatoria.estimate;
  if (!rubro.blocked && amount <= rubro.free) return 0;
  return Math.max(amount - rubro.free, 0);
}

/** Dónde se usa una convocatoria publicada en la demo o en los datos de ejemplo, para abrirla desde un enlace. */
export function emergenciaDeConvocatoria(id: string, demoConvocatorias: { id: string; emergencia: string }[]): string | undefined {
  return demoConvocatorias.find((item) => item.id === id)?.emergencia ?? EMERGENCIAS.find((item) => item.convocatorias.some((conv) => conv.id === id))?.id;
}

/* ---------- Publicar una convocatoria ---------- */

/** Un id que no choca con los de ejemplo ni con otra convocatoria de la misma necesidad. */
export const nuevaConvocatoriaId = (necesidad: string) => `conv-${necesidad}-${Date.now().toString(36)}`;

/** Lo que falta en el territorio, primero lo que tiene más por cubrir. */
export const pendientes = (view: Vista) =>
  view.necesidades.filter((necesidad) => necesidad.pending > 0).sort((a, b) => b.pending / b.qty - a.pending / a.qty);

/**
 * El precio de referencia sugerido: la mediana de la base de precios si cubre el producto; si no, la mediana de lo
 * que se ha pagado por lo mismo, primero en esta emergencia.
 */
export function precioSugerido(view: Vista, rubro: RubroId, unit: string): { price: number; n: number; where: "base" | "esta" | "otras" | "ninguna" } {
  const enBase = referenciaDeItem(baseActual().rows, itemSugerido(view, rubro, unit), view.emergencia.municipios[0]?.department ?? "Nacional");
  if (enBase) return { price: Math.round(enBase.precio), n: enBase.n, where: "base" };
  const here = view.asignaciones.filter((item) => item.rubro === rubro && item.unit === unit).map((item) => item.unitPrice);
  if (here.length) return { price: Math.round(median(here)), n: here.length, where: "esta" };
  const others = EMERGENCIAS.flatMap((emergencia) => emergencia.asignaciones)
    .filter((item) => item.rubro === rubro && item.unit === unit)
    .map((item) => item.unitPrice);
  if (others.length) return { price: Math.round(median(others)), n: others.length, where: "otras" };
  return { price: 0, n: 0, where: "ninguna" };
}

/** Cómo se llama lo que se compra: lo mismo que en compras anteriores, o la unidad en singular. */
export function itemSugerido(view: Vista, rubro: RubroId, unit: string): string {
  const seen = [...view.asignaciones, ...EMERGENCIAS.flatMap((emergencia) => emergencia.asignaciones)].find(
    (item) => item.rubro === rubro && item.unit === unit,
  );
  if (seen) return seen.item;
  return `${unit.charAt(0).toUpperCase()}${unit.slice(1)}`;
}

export function revisarPublicacion(view: Vista, necesidad: NecesidadVista, qty: number, refPrice: number, balance: number): Check[] {
  const rubro = rubroOf(view, necesidad.rubro);
  return revisarConvocatoria(
    { qty, refPrice },
    {
      unit: necesidad.unit,
      rubroName: rubro?.name ?? necesidad.rubro,
      needed: necesidad.qty,
      covered: necesidad.covered,
      open: necesidad.open,
      coveredBy: necesidad.coveredBy,
      free: rubro?.free ?? 0,
      balance,
    },
  );
}

/** Qué hacer cuando una revisión frena la publicación. */
export function queHacer(check: Check, necesidad: NecesidadVista): string {
  if (check.source === "Necesidades del territorio") {
    return necesidad.pending > 0
      ? `Baja la cantidad a ${number(necesidad.pending)} o menos.`
      : "Elige otra necesidad: esta ya tiene quien la compre.";
  }
  if (check.source === "Cupo dinámico") return "Baja la cantidad, o pide a coordinación que mueva el reparto o que entre un aporte.";
  if (check.source === "Aportes") return "Baja la cantidad o el precio: tu saldo no alcanza para comprarlo todo.";
  return "Revisa los datos de la convocatoria.";
}

/* ---------- En qué se fue la plata ---------- */

export interface Gasto {
  id: string;
  name: string;
  assigned: number;
  paid: number;
  espera: number;
  frenado: number;
}

/** Lo asignado por rubro o por municipio, partido en girado, en espera y frenado. Lo más grande primero. */
export function gastoPor(pagos: Pago[], by: "rubro" | "municipio", nameOf: (id: string) => string): Gasto[] {
  const groups = new Map<string, Gasto>();
  for (const pago of pagos) {
    if (pago.rejected) continue;
    const id = by === "rubro" ? pago.asignacion.rubro : pago.asignacion.municipio;
    const item = groups.get(id) ?? { id, name: nameOf(id), assigned: 0, paid: 0, espera: 0, frenado: 0 };
    item.assigned += pago.entrega.amount;
    if (pago.phase === "pagada") item.paid += pago.entrega.amount;
    if (pago.phase === "espera") item.espera += pago.entrega.amount;
    if (pago.phase === "frenada") item.frenado += pago.entrega.amount;
    groups.set(id, item);
  }
  return [...groups.values()].sort((a, b) => b.assigned - a.assigned);
}
