// Giros: lo que pasa después de las tres llaves. Una entrega con sus tres llaves todavía no está
// pagada: se ordena el giro, se revisa todo otra vez justo antes (entre la asignación y el giro
// pueden pasar días) y quien paga (la fiducia o la tesorería) registra el comprobante.
// Montos en millones. Una factura (un CUFE) se gira una sola vez.

import type { GiroState } from "./cadena";
import type { DianAnswer } from "./dian";
import { CHARGED, EXAMPLES, assignedOf, chargedWith, dateShort, deliveryLabel, nitBase, shortCufe, type Charged } from "./facturas";
import { findProvider, findRow, money, phaseOf, type Check, type Delivery, type KeyId, type KeyStatus, type Phase, type Row } from "./llaves";
import { assignmentsOf, keysOf, providersOf, type DemoState } from "./store";

export type { GiroState } from "./cadena";

/** Por qué un giro quedó frenado o marcado. Las alertas se arman con esto. */
export type Flag =
  | "sin-factura"
  | "doble-pago"
  | "facturado-de-mas"
  | "girado-de-mas"
  | "proveedor"
  | "tope-proveedor"
  | "dian"
  | "reclamo"
  | "dian-caida"
  | "beneficiario";

export interface GiroCheck extends Check {
  flag?: Flag;
  /** Si frena, nadie la puede saltar: el giro se rechaza. Las demás las decide una persona. */
  hard?: boolean;
}

export interface Giro {
  id: string;
  delivery: string;
  cufe: string;
  /** NIT de quien recibe la plata: el proveedor o, si la factura se endosó, el tenedor legítimo. */
  payee: string;
  payeeName: string;
  amount: number;
  state: GiroState;
  /** Cuándo se ordenó. */
  at: string;
  /** Quién ejecuta el pago: la fiducia o la tesorería del actor que compró. */
  payer: string;
  checks: GiroCheck[];
  flags: Flag[];
  reason?: string;
  receipt?: string;
  paidAt?: string;
}

export const GIRO_STATE_LABEL: Record<GiroState, string> = {
  ordenado: "Ordenado",
  pagado: "Pagado",
  retenido: "Retenido",
  rechazado: "Bloqueado",
};

const PAYERS: Record<string, string> = {
  fondo: "Fiducia del fondo",
  gobernacion: "Tesorería de la Gobernación",
  cooperacion: "Cooperación internacional",
  ong: "Tesorería de la fundación",
  privados: "Aportes de empresas",
};

export const payerOf = (actor: string) => PAYERS[actor] ?? "Tesorería";

/* ---------- Giros de ejemplo: lo que ya se pagó antes de la bitácora ---------- */

const HISTORY = [
  { delivery: "mercados-istmina-1", at: "2026-11-12T10:20:00", receipt: "CMP-004530" },
  { delivery: "agua-tado-1", at: "2026-11-20T09:45:00", receipt: "CMP-004812" },
  { delivery: "mercados-istmina-2", at: "2026-11-24T11:10:00", receipt: "CMP-004907" },
  { delivery: "agua-tado-2", at: "2026-11-28T15:30:00", receipt: "CMP-005066" },
];

export const PAST_GIROS: Giro[] = HISTORY.flatMap(({ delivery, at, receipt }): Giro[] => {
  const row = findRow(delivery);
  const invoice = CHARGED.find((item) => item.delivery === delivery);
  const provider = row ? findProvider(row.assignment.provider) : undefined;
  if (!row || !invoice || !provider) return [];
  return [
    {
      id: `giro-${delivery}`,
      delivery,
      cufe: invoice.cufe,
      payee: provider.nit,
      payeeName: provider.name,
      amount: invoice.total,
      state: "pagado",
      at,
      payer: payerOf(row.assignment.actor),
      checks: [{ text: "Giro de ejemplo, anterior a la bitácora", state: "girada" }],
      flags: [],
      receipt,
      paidAt: at,
    },
  ];
});

/** La factura de las carpas en docs/ejemplos/factura-carpas-palmar.xml, para mostrar un giro retenido. */
const CARPAS_CUFE = "7aa7f464900f86e6e8e68fdff35d2d16867c15f6933a7d49a9035914ae9d81e9f399dbce83fda2dc36a9fa4a3f149d2f";

/** CUFE de las facturas de ejemplo: no existen en la DIAN, así que con ellas la consulta es simulada. */
const EXAMPLE_CUFES = new Set(
  [...CHARGED.map((item) => item.cufe), ...EXAMPLES.map((item) => item.doc.cufe), CARPAS_CUFE].map((cufe) => cufe.toLowerCase()),
);

/* ---------- Lo que se lee del estado ---------- */

export const girosOf = (demo: DemoState): Giro[] => [...demo.giros, ...PAST_GIROS];

export const allRows = (demo: DemoState): Row[] =>
  assignmentsOf(demo).flatMap((assignment) => assignment.deliveries.map((delivery) => ({ assignment, delivery })));

export const rowOf = (demo: DemoState, deliveryId: string) => allRows(demo).find((row) => row.delivery.id === deliveryId);

/** El giro más reciente de una entrega. */
export function giroFor(demo: DemoState, deliveryId: string): Giro | undefined {
  return girosOf(demo)
    .filter((giro) => giro.delivery === deliveryId)
    .sort((a, b) => b.at.localeCompare(a.at))[0];
}

/** La última factura que llegó para la entrega. */
export const invoiceFor = (demo: DemoState, deliveryId: string): Charged | undefined =>
  chargedWith(demo.invoices).find((item) => item.delivery === deliveryId);

/** Un giro ocupa plata mientras no esté bloqueado: ordenado, retenido o pagado. */
export const holdsMoney = (giro: Giro) => giro.state !== "rechazado";

const providerOfGiro = (demo: DemoState, giro: Giro) => rowOf(demo, giro.delivery)?.assignment.provider;

/** En qué va el pago de una entrega: las tres llaves ya no bastan, hace falta el giro pagado. */
export function payPhase(keys: Record<KeyId, KeyStatus>, giro?: Giro): Phase {
  if (giro?.state === "pagado") return "pagada";
  if (giro?.state === "retenido" || giro?.state === "rechazado") return "persona";
  const phase = phaseOf(keys);
  return phase === "pagada" ? "espera" : phase;
}

/**
 * Para cualquier pantalla que diga si una entrega está pagada: reemplaza a `phaseOf(keysOf(delivery, demo))`.
 * "pagada" solo cuando el giro tiene comprobante; con las tres llaves y sin giro, sigue en "espera".
 */
export const livePhase = (demo: DemoState, delivery: Delivery): Phase =>
  payPhase(keysOf(delivery, demo), giroFor(demo, delivery.id));

/** Las tres llaves giraron y no hay un giro en curso. */
export const readyToOrder = (keys: Record<KeyId, KeyStatus>, giro?: Giro) =>
  phaseOf(keys) === "pagada" && (!giro || giro.state === "rechazado");

/* ---------- La DIAN, justo antes de girar ---------- */

export async function askDian(cufe: string, nit: string): Promise<DianAnswer> {
  if (EXAMPLE_CUFES.has(cufe.toLowerCase())) return { source: "simulado" };
  try {
    const response = await fetch("/api/dian", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ cufe, nit: nitBase(nit) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { source: "caido", error: `La consulta respondió ${response.status}` };
    return (await response.json()) as DianAnswer;
  } catch (error) {
    return { source: "caido", error: error instanceof Error ? error.message : "Sin respuesta" };
  }
}

/**
 * Qué hacer si la DIAN (o Croma) no responde justo cuando hay que girar.
 *
 * "retener": el giro espera a que la DIAN vuelva o a que decida una persona. Es lo seguro, pero en
 * una emergencia puede dejar sin agua a un albergue por una caída de un servicio externo.
 * "girar": se paga igual y queda marcado como "sin verificar" en las alertas para revisarlo después.
 *
 * Datos útiles: row.assignment.rubro ("agua" | "albergue" | "salud" | "alimentacion" | "aseo"),
 * amount (millones), y providersOf(demo) si quieres mirar cuánto lleva validado el proveedor.
 */
export function whenDianIsDown(row: Row, amount: number): "girar" | "retener" {
  // TODO(Sebas): define la regla. Mientras tanto, lo conservador: retener siempre.
  void row;
  void amount;
  return "retener";
}

/* ---------- Los chequeos antes de girar ---------- */

export interface GateResult {
  state: GiroState;
  amount: number;
  cufe: string;
  payee: { nit: string; name: string };
  checks: GiroCheck[];
  flags: Flag[];
  reason?: string;
}

const CUFE_SHAPE = /^[0-9a-f]{96}$/i;
const EPSILON = 0.0001;

export function checkBeforeGiro(row: Row, keys: Record<KeyId, KeyStatus>, demo: DemoState, dian: DianAnswer): GateResult {
  const checks: GiroCheck[] = [];
  const provider = providersOf(demo).find((item) => nitBase(item.nit) === nitBase(row.assignment.provider));
  let payee = { nit: provider?.nit ?? row.assignment.provider, name: provider?.name ?? "Proveedor" };
  const invoice = invoiceFor(demo, row.delivery.id);
  const amount = invoice?.total ?? 0;
  const holding = girosOf(demo).filter(holdsMoney);

  const finish = (): GateResult => {
    const stops = checks.filter((check) => check.state === "frenada");
    const hard = stops.find((check) => check.hard);
    const flags = [
      ...new Set(
        checks.filter((check) => check.flag && (check.state !== "girada" || check.flag === "beneficiario")).map((check) => check.flag!),
      ),
    ];
    return {
      state: hard ? "rechazado" : stops.length > 0 ? "retenido" : "ordenado",
      amount,
      cufe: invoice?.cufe ?? "",
      payee,
      checks,
      flags,
      reason: (hard ?? stops[0])?.text,
    };
  };

  // 1. Las tres llaves.
  const allKeys = phaseOf(keys) === "pagada";
  checks.push({
    text: allKeys ? "Las tres llaves giraron" : "Falta alguna de las tres llaves",
    source: "Tres llaves",
    state: allKeys ? "girada" : "frenada",
    hard: true,
  });

  // 2. Sin factura no hay giro: el CUFE es lo que se gira.
  if (!invoice) {
    checks.push({
      text: "No hay factura electrónica para esta entrega: sin CUFE no hay giro",
      source: "Facturas de la plataforma",
      state: "frenada",
      hard: true,
      flag: "sin-factura",
    });
    return finish();
  }

  // 3. Una factura, un giro.
  const twin = holding.find((giro) => giro.cufe.toLowerCase() === invoice.cufe.toLowerCase());
  const twinRow = twin ? rowOf(demo, twin.delivery) : undefined;
  checks.push(
    twin
      ? {
          text: `Esta factura ya tiene un giro: ${twinRow ? deliveryLabel(twinRow) : "otra entrega"}, ${money(twin.amount)} el ${dateShort(twin.at)}`,
          source: "Bitácora de giros",
          state: "frenada",
          hard: true,
          flag: "doble-pago",
        }
      : { text: `Su CUFE no se ha girado antes (${shortCufe(invoice.cufe)})`, source: "Bitácora de giros", state: "girada" },
  );

  // 4. Lo facturado no pasa de lo asignado. Si pasa, hay que ampliar la asignación, y eso descuenta del cupo.
  const assigned = assignedOf(row);
  const overInvoiced = amount - assigned > EPSILON;
  checks.push({
    text: overInvoiced
      ? `Facturó ${money(amount)} y la entrega tiene asignados ${money(assigned)}: para girar hay que ampliar la asignación`
      : `Facturado ${money(amount)}, dentro de lo asignado (${money(assigned)})`,
    source: "Cuadre de la asignación",
    state: overInvoiced ? "frenada" : "girada",
    hard: true,
    flag: "facturado-de-mas",
  });

  // 5. Lo girado no pasa de lo facturado: la entrega no puede tener otro giro en curso.
  const already = holding.filter((giro) => giro.delivery === row.delivery.id).reduce((sum, giro) => sum + giro.amount, 0);
  checks.push({
    text:
      already > EPSILON
        ? `La entrega ya tiene giros por ${money(already)}: otro giro pasaría lo facturado`
        : "La entrega no tiene otro giro en curso",
    source: "Bitácora de giros",
    state: already > EPSILON ? "frenada" : "girada",
    hard: true,
    flag: "girado-de-mas",
  });

  // 6. El proveedor sigue validado. Rechazado no se le gira; en revisión lo decide una persona.
  const validated = provider?.status === "validado";
  checks.push({
    text: validated
      ? `${payee.name} sigue validado`
      : `${payee.name} está ${provider?.status === "rechazado" ? "rechazado" : "en revisión"}`,
    source: "Proveedores",
    state: validated ? "girada" : "frenada",
    hard: provider?.status === "rechazado",
    flag: "proveedor",
  });

  // 7. Lo girado al proveedor no pasa su tope (quien se inscribió tarde tiene uno menor).
  const cap = provider?.cap ?? 0;
  const toProvider = holding
    .filter((giro) => nitBase(providerOfGiro(demo, giro) ?? "") === nitBase(row.assignment.provider))
    .reduce((sum, giro) => sum + giro.amount, 0);
  const overCap = toProvider + amount - cap > EPSILON;
  checks.push({
    text: overCap
      ? `Con este giro recibiría ${money(toProvider + amount)} y su tope es ${money(cap)}`
      : `Con este giro lleva ${money(toProvider + amount)} de su tope de ${money(cap)}`,
    source: "Reglas de inscripción",
    state: overCap ? "frenada" : "girada",
    flag: "tope-proveedor",
  });

  // 8. La DIAN, consultada ahora y no cuando se cargó la factura.
  if (dian.source === "simulado") {
    const shaped = CUFE_SHAPE.test(invoice.cufe);
    checks.push({
      text: shaped ? "La DIAN la reconoce como factura electrónica" : "El CUFE no tiene la forma de uno de la DIAN",
      source: "DIAN (simulado)",
      state: shaped ? "girada" : "frenada",
      flag: "dian",
    });
  } else if (dian.source === "caido") {
    const rule = whenDianIsDown(row, amount);
    checks.push({
      text:
        rule === "girar"
          ? "La DIAN no respondió: se gira por urgencia y queda marcado para revisar"
          : "La DIAN no respondió: el giro espera a que vuelva o a que decida una persona",
      source: "DIAN vía Croma",
      state: rule === "girar" ? "espera" : "frenada",
      flag: "dian-caida",
    });
  } else {
    checks.push({
      text: dian.found ? "La DIAN tiene la factura registrada con ese CUFE" : "La DIAN no tiene una factura con ese CUFE y ese NIT",
      source: "DIAN vía Croma",
      state: dian.found ? "girada" : "frenada",
      flag: "dian",
    });
    if (dian.claimed) {
      checks.push({
        text: "El comprador registró un reclamo sobre la factura (evento 031)",
        source: "DIAN vía Croma",
        state: "frenada",
        flag: "reclamo",
      });
    }
    if (dian.received) {
      checks.push({ text: "La DIAN registra el recibo del bien o del servicio (evento 032)", source: "DIAN vía Croma", state: "girada" });
    }
    if (dian.holder && nitBase(dian.holder.nit) !== nitBase(payee.nit)) {
      payee = { nit: dian.holder.nit, name: dian.holder.name || `NIT ${dian.holder.nit}` };
      checks.push({
        text: `La factura cambió de dueño: el giro va al tenedor legítimo, ${payee.name}`,
        source: "DIAN vía Croma",
        state: "girada",
        flag: "beneficiario",
      });
    }
  }

  return finish();
}

/* ---------- Alertas: lo que se sale de lo común en los giros ---------- */

export type AlertKind = "doble-pago" | "girado-de-mas" | "beneficiario" | "sin-verificar" | "fraccionamiento" | "monto-atipico";

export interface GiroAlert {
  id: string;
  kind: AlertKind;
  chip: string;
  tone: "alert" | "warn";
  headline: string;
  detail: string;
  amount: number;
  at: string;
  delivery?: string;
}

/** Días en los que se suman los giros a un proveedor para ver si alguien partió una compra. */
export const SPLIT_WINDOW_DAYS = 30;
/** Un giro es atípico si pasa esta cantidad de veces la mediana de los anteriores al mismo proveedor. */
export const ATYPICAL_FACTOR = 2.5;

const DAY = 86_400_000;
const time = (at: string) => new Date(at).getTime();

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function giroAlerts(demo: DemoState): GiroAlert[] {
  const alerts: GiroAlert[] = [];
  const giros = girosOf(demo);
  const holding = giros.filter(holdsMoney);
  const providers = providersOf(demo);
  const label = (deliveryId: string) => {
    const row = rowOf(demo, deliveryId);
    return row ? deliveryLabel(row) : deliveryId;
  };

  // 1. Intentos de pagar dos veces la misma factura. El giro se bloqueó, pero alguien lo intentó.
  for (const giro of demo.giros) {
    if (giro.state !== "rechazado" || !giro.flags.includes("doble-pago")) continue;
    alerts.push({
      id: `doble-${giro.id}`,
      kind: "doble-pago",
      chip: "Doble pago",
      tone: "alert",
      headline: `Se intentó girar otra vez una factura que ya tenía giro`,
      detail: `${label(giro.delivery)}. ${giro.reason ?? ""}`,
      amount: giro.amount,
      at: giro.at,
      delivery: giro.delivery,
    });
  }

  // 2. Girado de más en una entrega. Los chequeos lo impiden; si aparece, alguien tocó los datos.
  const byDelivery = new Map<string, Giro[]>();
  for (const giro of holding) byDelivery.set(giro.delivery, [...(byDelivery.get(giro.delivery) ?? []), giro]);
  for (const [deliveryId, list] of byDelivery) {
    const row = rowOf(demo, deliveryId);
    if (!row) continue;
    const girado = list.reduce((sum, giro) => sum + giro.amount, 0);
    const limit = Math.min(invoiceFor(demo, deliveryId)?.total ?? Infinity, assignedOf(row));
    if (girado - limit <= EPSILON) continue;
    alerts.push({
      id: `de-mas-${deliveryId}`,
      kind: "girado-de-mas",
      chip: "Girado de más",
      tone: "alert",
      headline: `Se giraron ${money(girado)} y el límite era ${money(limit)}`,
      detail: `${label(deliveryId)}: lo girado pasa lo facturado o lo asignado.`,
      amount: girado - limit,
      at: list[0].at,
      delivery: deliveryId,
    });
  }

  for (const giro of holding) {
    // 3. La plata va a alguien distinto del proveedor de la asignación.
    const provider = providerOfGiro(demo, giro);
    if (provider && nitBase(provider) !== nitBase(giro.payee)) {
      alerts.push({
        id: `beneficiario-${giro.id}`,
        kind: "beneficiario",
        chip: "Otro beneficiario",
        tone: "warn",
        headline: `El giro va a ${giro.payeeName} y no al proveedor`,
        detail: `${label(giro.delivery)}. Revisar el endoso de la factura antes de que salga la plata.`,
        amount: giro.amount,
        at: giro.at,
        delivery: giro.delivery,
      });
    }

    // 4. Se giró sin poder verificar la factura en la DIAN.
    if (giro.flags.includes("dian-caida") && giro.state !== "retenido") {
      alerts.push({
        id: `sin-verificar-${giro.id}`,
        kind: "sin-verificar",
        chip: "Sin verificar",
        tone: "warn",
        headline: "Se giró sin poder consultar la factura en la DIAN",
        detail: `${label(giro.delivery)}. Verificarla cuando la consulta vuelva.`,
        amount: giro.amount,
        at: giro.at,
        delivery: giro.delivery,
      });
    }
  }

  // 5. Fraccionamiento: varios giros al mismo proveedor, cada uno por debajo de su tope,
  // que juntos en pocos días lo pasan. Es la forma de partir una compra para esquivar el tope.
  const byProvider = new Map<string, Giro[]>();
  for (const giro of holding) {
    const provider = providerOfGiro(demo, giro);
    if (provider) byProvider.set(nitBase(provider), [...(byProvider.get(nitBase(provider)) ?? []), giro]);
  }
  for (const [nit, list] of byProvider) {
    const provider = providers.find((item) => nitBase(item.nit) === nit);
    if (!provider || provider.cap <= 0) continue;
    const sorted = [...list].sort((a, b) => time(a.at) - time(b.at));
    for (const [index, giro] of sorted.entries()) {
      const window = sorted.slice(0, index + 1).filter((item) => time(giro.at) - time(item.at) <= SPLIT_WINDOW_DAYS * DAY);
      const total = window.reduce((sum, item) => sum + item.amount, 0);
      if (window.length < 2 || window.some((item) => item.amount >= provider.cap) || total <= provider.cap) continue;
      alerts.push({
        id: `fraccion-${nit}`,
        kind: "fraccionamiento",
        chip: "Fraccionamiento",
        tone: "alert",
        headline: `${window.length} giros a ${provider.name} suman ${money(total)} en ${SPLIT_WINDOW_DAYS} días`,
        detail: `Ninguno pasa su tope de ${money(provider.cap)}, pero juntos sí: puede ser una compra partida para esquivarlo.`,
        amount: total - provider.cap,
        at: giro.at,
      });
      break;
    }

    // 6. Monto atípico: un giro muy por encima de lo que se le suele girar al mismo proveedor.
    for (const giro of sorted) {
      const before = sorted.filter((item) => time(item.at) < time(giro.at)).map((item) => item.amount);
      if (before.length < 2 || giro.amount <= ATYPICAL_FACTOR * median(before)) continue;
      alerts.push({
        id: `atipico-${giro.id}`,
        kind: "monto-atipico",
        chip: "Monto atípico",
        tone: "warn",
        headline: `${money(giro.amount)} a ${provider.name}: ${(giro.amount / median(before)).toLocaleString("es-CO", { maximumFractionDigits: 1 })} veces lo usual`,
        detail: `${label(giro.delivery)}. La mediana de sus ${before.length} giros anteriores es ${money(median(before))}.`,
        amount: giro.amount,
        at: giro.at,
        delivery: giro.delivery,
      });
    }
  }

  return alerts.sort((a, b) => b.at.localeCompare(a.at));
}
