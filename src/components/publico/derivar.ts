// Lo que las páginas públicas derivan de la vista y que `vista()` no trae hecho: el estado de un pago para
// filtrar, el territorio agrupado por municipio y el viaje de un pago paso a paso. Funciones puras.

import type { Aporte, Municipio } from "@/lib/datos";
import { daysBetween, isBlocked, KEYS, money, number, pesos, RUBRO_IDS, topes, type Check, type KeyId, type RubroId } from "@/lib/llaves";
import { findActor, type NecesidadVista, type Pago, type Vista } from "@/lib/vista";

/* ---------- Estado de un pago ---------- */

export type Estado = "pagada" | "espera" | "frenada" | "rechazada";

export const ESTADOS: { id: Estado; label: string }[] = [
  { id: "pagada", label: "Girados" },
  { id: "espera", label: "En espera" },
  { id: "frenada", label: "Frenados" },
  { id: "rechazada", label: "Rechazados" },
];

export const estadoDe = (pago: Pago): Estado => (pago.rejected ? "rechazada" : pago.phase);

export const isEstado = (value: string | null): value is Estado => ESTADOS.some((estado) => estado.id === value);

export const isRubro = (value: string | null): value is RubroId => RUBRO_IDS.some((rubro) => rubro === value);

/** Lo que suman unos pagos, en millones. */
export const sumaDe = (pagos: Pago[]) => pagos.reduce((sum, pago) => sum + pago.entrega.amount, 0);

/** Para buscar sin que importen tildes ni mayúsculas. */
export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/* ---------- La plata ---------- */

export interface AportesDeActor {
  id: string;
  name: string;
  kind?: string;
  amount: number;
  aportes: Aporte[];
  /** Quién ejecuta esta plata, si no la ejecuta el mismo actor. */
  via?: string;
}

/** Los aportes agrupados por quien los puso, el más grande primero. */
export function aportesPorActor(view: Vista): AportesDeActor[] {
  const groups = new Map<string, AportesDeActor>();
  for (const aporte of view.aportes) {
    const actor = findActor(aporte.actor);
    const group = groups.get(aporte.actor) ?? { id: aporte.actor, name: actor?.name ?? aporte.actor, kind: actor?.kind, amount: 0, aportes: [] };
    group.amount += aporte.amount;
    group.aportes.push(aporte);
    if (aporte.via) group.via = findActor(aporte.via)?.name ?? aporte.via;
    groups.set(aporte.actor, group);
  }
  return [...groups.values()].sort((a, b) => b.amount - a.amount);
}

/**
 * Los topes por rubro si entrara más plata a la caja: la misma regla del cupo dinámico (`topes`) con un total
 * mayor. Lo asignado no cambia; el tope sube y lo libre con él.
 */
export function simularTopes(view: Vista, extra: number): Record<RubroId, { tope: number; free: number; blocked: boolean }> {
  const tope = topes(
    view.totales.comprometido + extra,
    view.pcts,
    view.rubros.map((rubro) => ({ id: rubro.id, assigned: rubro.assigned })),
  );
  return Object.fromEntries(
    view.rubros.map((rubro) => [
      rubro.id,
      { tope: tope[rubro.id], free: Math.max(tope[rubro.id] - rubro.assigned, 0), blocked: isBlocked(tope[rubro.id], rubro.assigned) },
    ]),
  ) as Record<RubroId, { tope: number; free: number; blocked: boolean }>;
}

/** Lo que otros le confiaron a un actor para que lo ejecute (las donaciones de personas, por ejemplo). */
export const confiadoA = (view: Vista, actor: string) =>
  view.aportes.filter((aporte) => aporte.via === actor).reduce((sum, aporte) => sum + aporte.amount, 0);

/* ---------- Convocatorias ---------- */

/** Lo que costarían las convocatorias abiertas al precio de referencia, en millones. */
export const estimadoAbierto = (view: Vista) =>
  view.convocatorias.filter((item) => item.status === "abierta").reduce((sum, item) => sum + item.estimate, 0);

/** Las líneas de la bitácora en que coordinación movió el reparto por rubro. */
export const cambiosDeReparto = (view: Vista) =>
  view.log.filter((entry) => entry.who === "Coordinación de la emergencia" && /reparto|porcentaje| %/.test(entry.what));

/* ---------- Territorio ---------- */

export interface MunicipioVista {
  municipio: Municipio;
  necesidades: NecesidadVista[];
  /** Pedidos con todo lo que pidieron ya asignado. */
  cubiertas: number;
  /** De 0 a 1: en promedio, cuánto de lo pedido ya tiene quien lo compre. */
  coverage: number;
  /** Las fuentes de sus pedidos (casi siempre una: la evaluación de daños de su alcaldía). */
  sources: string[];
}

const share = (necesidad: NecesidadVista) => Math.min(necesidad.covered / necesidad.qty, 1);

export function porMunicipio(view: Vista): MunicipioVista[] {
  return view.emergencia.municipios.map((municipio) => {
    const necesidades = view.necesidades
      .filter((necesidad) => necesidad.municipio === municipio.id)
      .sort((a, b) => b.pending / b.qty - a.pending / a.qty);
    return {
      municipio,
      necesidades,
      cubiertas: necesidades.filter((necesidad) => necesidad.covered >= necesidad.qty).length,
      coverage: necesidades.length ? necesidades.reduce((sum, necesidad) => sum + share(necesidad), 0) / necesidades.length : 0,
      sources: [...new Set(necesidades.map((necesidad) => necesidad.source))],
    };
  });
}

/* ---------- El viaje de un pago ---------- */

/** hecho: pasó. espera: le falta algo a alguien. frenado: una regla lo detuvo. pendiente: aún no llega. omitido: no aplica. */
export type PasoEstado = "hecho" | "espera" | "frenado" | "pendiente" | "omitido" | "rechazado";

export interface Paso {
  id: string;
  title: string;
  date?: string;
  state: PasoEstado;
  text: string;
  /** Una revisión que importa en este paso: la que lo frenó o lo que falta. */
  note?: { tone: "alerta" | "espera" | "neutral"; text: string; source?: string };
  detail?: { label: string; value: string }[];
  /** El último paso: el giro. Se pinta en verde cuando pasa. */
  final?: boolean;
}

const fromKey = (state: "girada" | "espera" | "frenada"): PasoEstado => (state === "girada" ? "hecho" : state === "frenada" ? "frenado" : "espera");

/** La revisión que frenó una llave, aunque después una persona la haya liberado. */
const stopped = (checks: Check[]) => checks.find((check) => check.state === "frenada");
const waiting = (checks: Check[]) => checks.find((check) => check.state === "espera");

/** La revisión que frenó una llave: en rojo si sigue frenada; en gris si una persona ya la liberó. */
function stopNote(state: "girada" | "espera" | "frenada", check: Check): Paso["note"] {
  if (state === "frenada") return { tone: "alerta", text: check.text, source: check.source };
  return { tone: "neutral", text: `Se frenó y una persona lo liberó: ${check.text.charAt(0).toLowerCase()}${check.text.slice(1)}`, source: check.source };
}

const cufeShort = (cufe: string) => `${cufe.slice(0, 8)}…${cufe.slice(-6)}`;

/** Lo que le falta a cada llave, dicho como lo entiende quien lee. */
export function faltaDe(pago: Pago, key: KeyId): string {
  const municipio = pago.municipio?.name ?? "la comunidad";
  const provider = pago.provider?.name ?? "el proveedor";
  if (key === "cupo") return `que ${pago.buyer} firme la asignación`;
  if (key === "datos") return pago.entrega.invoice ? "que la plataforma revise la factura" : `que ${provider} cargue la factura`;
  return `que la junta de ${municipio} confirme que llegó`;
}

/** Las llaves que todavía no giran. */
export const llavesPendientes = (pago: Pago) => KEYS.filter((key) => pago.keys[key.id].state !== "girada");

export function viajeDe(pago: Pago, view: Vista): Paso[] {
  const { asignacion, entrega, keys, necesidad } = pago;
  const municipio = pago.municipio?.name ?? "el municipio";
  const provider = pago.provider?.name ?? "el proveedor";
  const unit = asignacion.unit;
  const steps: Paso[] = [];

  /* 1. La necesidad */
  steps.push(
    necesidad
      ? {
          id: "necesidad",
          title: "La necesidad",
          date: necesidad.date,
          state: "hecho",
          text: `${municipio} pidió ${number(necesidad.qty)} ${necesidad.unit} para ${number(necesidad.families)} familias.`,
          detail: [
            { label: "Fuente", value: necesidad.source },
            { label: "Prioridad", value: necesidad.priority === "alta" ? "Alta" : "Media" },
          ],
        }
      : { id: "necesidad", title: "La necesidad", state: "omitido", text: "Esta compra no está atada a un pedido del territorio." },
  );

  /* 2. La convocatoria */
  const convocatoria = asignacion.convocatoria ? view.convocatorias.find((item) => item.id === asignacion.convocatoria) : undefined;
  steps.push(
    convocatoria
      ? {
          id: "convocatoria",
          title: "La convocatoria",
          date: convocatoria.opened,
          state: "hecho",
          text: `${convocatoria.buyerName} publicó la compra de ${number(convocatoria.qty)} ${convocatoria.unit} y ${
            convocatoria.ofertas.length === 1 ? "llegó una oferta" : `llegaron ${number(convocatoria.ofertas.length)} ofertas`
          }.`,
          detail: [
            { label: "Precio de referencia", value: `${pesos(convocatoria.refPrice)} por unidad` },
            { label: "Ofertas", value: number(convocatoria.ofertas.length) },
            { label: "Cerraba", value: `${daysBetween(convocatoria.opened, convocatoria.closes)} días después` },
          ],
        }
      : { id: "convocatoria", title: "La convocatoria", state: "omitido", text: "Quien compra asignó directo, sin convocatoria en la plataforma." },
  );

  /* 3. La asignación: llave de Cupo */
  const totalQty = asignacion.entregas.reduce((sum, item) => sum + item.qty, 0);
  const cupoStop = stopped(keys.cupo.checks);
  const cupoWait = waiting(keys.cupo.checks);
  steps.push({
    id: "asignacion",
    title: "La asignación",
    date: asignacion.date,
    state: fromKey(keys.cupo.state),
    text: `${pago.buyer} le compró ${number(totalQty)} ${unit} a ${provider}${
      asignacion.entregas.length > 1 ? `, en ${asignacion.entregas.length} entregas. Esta es la entrega ${entrega.n}` : ""
    }.`,
    note: cupoStop
      ? stopNote(keys.cupo.state, cupoStop)
      : cupoWait
        ? { tone: "espera", text: cupoWait.text, source: cupoWait.source }
        : undefined,
    detail: [
      { label: "Precio pactado", value: `${pesos(asignacion.unitPrice)} por unidad` },
      { label: "Esta entrega", value: `${number(entrega.qty)} ${unit}` },
      { label: "Monto", value: money(entrega.amount) },
    ],
  });

  /* 4. La factura: llave de Datos */
  const invoice = entrega.invoice;
  const datosStop = stopped(keys.datos.checks);
  if (invoice) {
    const sameTotal = Math.abs(invoice.total - entrega.amount) < 0.05;
    steps.push({
      id: "factura",
      title: "La factura",
      date: invoice.date,
      state: fromKey(keys.datos.state),
      text: `${provider} cargó la factura electrónica ${invoice.number} por ${money(invoice.total)}${sameTotal ? "" : `; lo pactado era ${money(entrega.amount)}`}.`,
      note: datosStop ? stopNote(keys.datos.state, datosStop) : undefined,
      detail: [
        { label: "Número", value: invoice.number },
        { label: "CUFE", value: cufeShort(invoice.cufe) },
        { label: "Precio facturado", value: `${pesos(invoice.unitPrice)} por unidad` },
        { label: "Total", value: money(invoice.total) },
      ],
    });
  } else {
    steps.push({
      id: "factura",
      title: "La factura",
      state: pago.rejected ? "omitido" : "pendiente",
      text: pago.rejected ? "No llegó factura." : `Espera que ${provider} cargue la factura electrónica.`,
    });
  }

  /* 5. El recibido: llave de Recibido */
  const received = entrega.received;
  const recibidoStop = stopped(keys.recibido.checks);
  if (received) {
    const complete = received.qty >= entrega.qty;
    steps.push({
      id: "recibido",
      title: "El recibido",
      date: received.date,
      state: fromKey(keys.recibido.state),
      text: complete
        ? `${received.by} confirmó que llegaron ${number(received.qty)} ${unit}.`
        : `${received.by} dijo que llegaron ${number(received.qty)} de ${number(entrega.qty)} ${unit}.`,
      note: recibidoStop ? stopNote(keys.recibido.state, recibidoStop) : undefined,
      detail: [
        { label: "Llegaron", value: `${number(received.qty)} de ${number(entrega.qty)}` },
        { label: "Cómo", value: keys.recibido.checks.find((check) => check.source)?.source ?? "Código por SMS" },
      ],
    });
  } else if (pago.rejected) {
    steps.push({ id: "recibido", title: "El recibido", state: "omitido", text: "La entrega no se hizo." });
  } else {
    const sent = keys.recibido.checks.find((check) => check.state === "girada");
    steps.push({
      id: "recibido",
      title: "El recibido",
      state: "pendiente",
      text: `Espera que la junta de ${municipio} confirme con su código.`,
      note: sent ? { tone: "neutral", text: sent.text, source: sent.source } : undefined,
    });
  }

  /* 6. La decisión de una persona, si la hubo */
  const decision = entrega.decision;
  if (decision) {
    steps.push({
      id: "decision",
      title: decision.outcome === "liberado" ? "Una persona lo liberó" : "Una persona lo rechazó",
      date: decision.date,
      state: decision.outcome === "liberado" ? "hecho" : "rechazado",
      text: `${decision.by}: «${decision.note}»`,
    });
  }

  /* 7. El pago */
  if (entrega.paid) {
    steps.push({
      id: "pago",
      title: "El pago",
      date: entrega.paid,
      state: "hecho",
      final: true,
      text: `Se giraron ${money(entrega.amount)} a ${provider}, con sus tres llaves.`,
      detail: necesidad ? [{ label: "De la necesidad al pago", value: `${number(daysBetween(necesidad.date, entrega.paid))} días` }] : undefined,
    });
  } else if (pago.rejected) {
    steps.push({
      id: "pago",
      title: "El pago",
      state: "rechazado",
      final: true,
      text: `No se pagó. Los ${money(entrega.amount)} volvieron al saldo de ${pago.buyer}.`,
    });
  } else if (pago.phase === "frenada") {
    const key = KEYS.find((item) => keys[item.id].state === "frenada");
    steps.push({
      id: "pago",
      title: "El pago",
      state: "frenado",
      final: true,
      text: `${key ? `La llave de ${key.name} lo frenó` : "Una regla lo frenó"}. Ahora lo decide una persona de coordinación; la plata sigue en la caja.`,
    });
  } else {
    const missing = llavesPendientes(pago);
    steps.push({
      id: "pago",
      title: "El pago",
      state: "pendiente",
      final: true,
      text: `Se gira solo cuando giren las tres llaves. Falta ${missing.map((key) => faltaDe(pago, key.id)).join(" y ")}.`,
    });
  }

  return steps;
}
