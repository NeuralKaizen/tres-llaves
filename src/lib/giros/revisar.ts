// El giro: lo que pasa cuando giraron las tres llaves. Antes de que salga la plata se revisa todo otra vez,
// porque entre la factura y el giro pueden pasar días: la factura se pudo endosar (hay que pagarle al nuevo
// dueño), el comprador la pudo reclamar en la DIAN o alguien pudo liberar a mano un pago que no debía.
// Aquí está la lógica pura: sirve en el navegador, en el servidor y en las pruebas.

import { cufeOf, type EmergenciaId } from "@/lib/datos";
import { dateShort, money, type Check, type KeyId } from "@/lib/llaves";
import type { Pago } from "@/lib/vista";

import type { GiroState } from "./cadena";
import type { DianAnswer } from "./dian";

export type { GiroState } from "./cadena";

/** Por qué se marcó un giro. Las que dicen `hard` en la revisión no las puede liberar una persona. */
export type Flag =
  | "sin-factura"
  | "doble-pago"
  | "facturado-de-mas"
  | "parcial"
  | "proveedor"
  | "dian"
  | "dian-caida"
  | "reclamo"
  | "beneficiario";

export interface Giro {
  emergencia: EmergenciaId;
  /** Id de la entrega: un giro por entrega. */
  entrega: string;
  folio: string;
  state: GiroState;
  /** ISO. */
  at: string;
  /** En millones. */
  amount: number;
  /** NIT del proveedor de la asignación. */
  provider: string;
  /** Quien recibe la plata: el proveedor o, si la factura se endosó, el nuevo dueño. */
  payee: { nit: string; name: string };
  cufe: string;
  /** Número del comprobante de la fiduciaria, si salió la plata. */
  comprobante?: string;
  /** Por qué no salió, si no salió. */
  reason?: string;
  flags: Flag[];
  /** Cómo se verificó la factura justo antes de girar. */
  verified: "dian" | "simulado" | "sin-verificar";
  /** Si estaba retenido y una persona lo liberó: lo que ya revisó y quién. */
  liberadas?: Flag[];
  liberadoPor?: string;
}

export interface GiroCheck extends Check {
  flag?: Flag;
  /** Una persona no puede liberarla: no hay giro posible. */
  hard?: boolean;
  /** La llave donde se ve si frena. */
  key?: KeyId;
}

export interface RevisionGiro {
  state: GiroState;
  amount: number;
  cufe: string;
  payee: { nit: string; name: string };
  checks: GiroCheck[];
  flags: Flag[];
  reason?: string;
  verified: Giro["verified"];
}

const EPSILON = 0.0001;
export const nitBase = (nit: string) => nit.split("-")[0].replace(/\D/g, "");

/* ---------- La DIAN de la demo ---------- */

/**
 * Las facturas de la demo tienen un CUFE que sale de su número (`cufeOf`), así que la DIAN se simula. Estas
 * tienen eventos RADIAN para mostrar los casos: una se endosó a una empresa de factoring y otra tiene un reclamo.
 * Empresas y NIT inventados.
 */
const RADIAN_DEMO: Record<string, { holder?: { nit: string; name: string }; claimed?: boolean }> = {
  "TLO-0931": { holder: { nit: "901777311-4", name: "Liquidez del Pacífico S.A.S." } },
  "VS-0502": { claimed: true },
};

/** Si la factura es de la demo: su CUFE es el que sale de su número. */
export const esDeLaDemo = (invoice: { number: string; cufe: string }) => invoice.cufe === cufeOf(invoice.number);

/** Lo que diría la DIAN de una factura de la demo. */
export function dianDeLaDemo(invoice: { number: string }, issuerNit: string): DianAnswer {
  const radian = RADIAN_DEMO[invoice.number];
  return {
    source: "dian",
    found: true,
    issuerNit,
    holder: radian?.holder ?? null,
    claimed: radian?.claimed ?? false,
    received: false,
    events: [
      ...(radian?.holder ? [{ code: "037", name: "Endoso en propiedad", date: "2026-12-01" }] : []),
      ...(radian?.claimed ? [{ code: "031", name: "Reclamo de la factura electrónica de venta", date: "2026-12-02" }] : []),
    ],
  };
}

/* ---------- Si la DIAN no responde ---------- */

/**
 * Qué hacer si la DIAN (o Croma) no responde justo cuando hay que girar.
 *
 * "retener": el giro espera a que la DIAN vuelva o a que decida una persona. Es lo seguro, pero en una
 * emergencia puede dejar sin agua a un albergue por la caída de un servicio externo.
 * "girar": se paga igual y queda en las alertas como "sin verificar" para revisarlo después.
 *
 * Datos útiles: pago.asignacion.rubro ("agua" | "albergue" | "salud" | "alimentacion" | "aseo"),
 * amount (millones), pago.provider?.status y pago.necesidad?.priority si la necesidad la trae.
 */
export function whenDianIsDown(pago: Pago, amount: number): "girar" | "retener" {
  // TODO(Sebas): define la regla. Mientras tanto, lo conservador: retener siempre.
  void pago;
  void amount;
  return "retener";
}

/* ---------- La revisión justo antes de girar ---------- */

export interface ContextoGiro {
  /** Los giros que ya existen, de todas las emergencias (los de antes de la demo también). */
  giros: Giro[];
  dian: DianAnswer;
  /** Las marcas que una persona ya revisó y liberó en este pago: no vuelven a frenar. */
  liberadas?: Flag[];
  /** Quién liberó, para dejarlo dicho en la revisión. */
  liberadoPor?: string;
}

export function revisarGiro(pago: Pago, { giros, dian, liberadas = [], liberadoPor }: ContextoGiro): RevisionGiro {
  const checks: GiroCheck[] = [];
  const invoice = pago.entrega.invoice;
  const provider = pago.provider;
  let payee = { nit: provider?.nit ?? pago.asignacion.provider, name: provider?.name ?? "El proveedor" };
  let verified: Giro["verified"] = dian.source === "caido" ? "sin-verificar" : "dian";
  if (invoice && esDeLaDemo(invoice)) verified = "simulado";

  // Lo que se gira: lo facturado, pero solo por lo que llegó si la comunidad recibió menos.
  const unit = pago.asignacion.unitPrice;
  const received = pago.entrega.received?.qty ?? pago.entrega.qty;
  const invoiced = invoice?.total ?? 0;
  const forReceived = Math.min(received, pago.entrega.qty) * (invoice?.unitPrice ?? unit) / 1e6;
  const amount = Math.min(invoiced, forReceived);

  const add = (check: GiroCheck) => {
    // Una persona ya revisó esto en este pago y lo liberó: se deja dicho y no frena otra vez.
    if (check.state === "frenada" && !check.hard && check.flag && liberadas.includes(check.flag)) {
      checks.push({ ...check, state: "girada", text: `${check.text}. ${liberadoPor ?? "Una persona"} lo revisó y lo liberó` });
      return;
    }
    checks.push(check);
  };

  const finish = (): RevisionGiro => {
    const stops = checks.filter((check) => check.state === "frenada");
    const hard = stops.find((check) => check.hard);
    const flags = [...new Set(checks.filter((check) => check.flag && (check.state !== "girada" || check.flag === "beneficiario" || check.flag === "parcial")).map((check) => check.flag!))];
    if (verified === "sin-verificar" && !flags.includes("dian-caida")) flags.push("dian-caida");
    return {
      state: hard ? "rechazado" : stops.length > 0 ? "retenido" : "pagado",
      amount,
      cufe: invoice?.cufe ?? "",
      payee,
      checks,
      flags,
      reason: (hard ?? stops[0])?.text,
      verified,
    };
  };

  // 1. Sin factura no hay giro: el CUFE es lo que se gira.
  if (!invoice) {
    add({ text: "No hay factura electrónica: sin CUFE no hay giro", source: "Facturas de la plataforma", state: "frenada", hard: true, flag: "sin-factura", key: "datos" });
    return finish();
  }

  // 2. Una factura, un giro: el CUFE no se ha pagado en ningún otro pago de ninguna emergencia.
  const twin = giros.find((giro) => giro.state === "pagado" && giro.entrega !== pago.entrega.id && giro.cufe.toLowerCase() === invoice.cufe.toLowerCase());
  add(
    twin
      ? {
          text: `La factura ${invoice.number} ya se giró el ${dateShort(twin.at.slice(0, 10))} en el pago ${twin.folio}: no se paga dos veces`,
          source: "Bitácora de giros",
          state: "frenada",
          hard: true,
          flag: "doble-pago",
          key: "datos",
        }
      : { text: `La factura ${invoice.number} no se ha girado antes`, source: "Bitácora de giros", state: "girada" },
  );

  // 3. Lo facturado no pasa de lo asignado: si pasa, hay que ampliar la asignación, y eso descuenta del cupo.
  const over = invoiced - pago.entrega.amount > EPSILON;
  add({
    text: over
      ? `Facturó ${money(invoiced)} y la entrega tiene asignados ${money(pago.entrega.amount)}`
      : `Facturado ${money(invoiced)}, dentro de lo asignado`,
    source: "Asignación firmada",
    state: over ? "frenada" : "girada",
    hard: true,
    flag: "facturado-de-mas",
    key: "datos",
  });

  // 4. Si llegó menos de lo pedido y una persona lo liberó, se gira solo lo que llegó.
  if (amount + EPSILON < invoiced) {
    add({
      text: `Se gira lo que llegó: ${received.toLocaleString("es-CO")} de ${pago.entrega.qty.toLocaleString("es-CO")} ${pago.asignacion.unit}, ${money(amount)} de ${money(invoiced)}`,
      source: "Recibido de la comunidad",
      state: "girada",
      flag: "parcial",
    });
  }

  // 5. El proveedor sigue validado. Rechazado no recibe plata; en revisión lo decide una persona.
  const status = provider?.status;
  add(
    status === "validado"
      ? { text: `${payee.name} sigue validado`, source: "RUES, DIAN y SECOP", state: "girada" }
      : {
          text: `${payee.name} está ${status === "rechazado" ? "rechazado" : "en revisión"}`,
          source: "Inscripción de proveedores",
          state: "frenada",
          hard: status === "rechazado",
          flag: "proveedor",
          key: "cupo",
        },
  );

  // 6. La DIAN, consultada ahora y no cuando se cargó la factura.
  const fuente = verified === "simulado" ? "DIAN (simulado)" : "DIAN vía Croma";
  if (dian.source === "caido" || dian.source === "simulado") {
    // "simulado" aquí es una factura real sin CROMA_API_KEY: no se pudo verificar, igual que si la DIAN estuviera caída.
    const rule = whenDianIsDown(pago, amount);
    add({
      text:
        rule === "girar"
          ? "La DIAN no respondió: se gira por urgencia y queda en las alertas para revisarla"
          : "La DIAN no respondió: el giro espera a que vuelva o a que decida una persona",
      source: fuente,
      state: rule === "girar" ? "girada" : "frenada",
      flag: "dian-caida",
      key: "datos",
    });
    verified = "sin-verificar";
  } else {
    add(
      dian.found
        ? { text: `La DIAN tiene la factura ${invoice.number} con ese CUFE`, source: fuente, state: "girada" }
        : { text: `La DIAN no tiene una factura con ese CUFE y ese NIT`, source: fuente, state: "frenada", flag: "dian", key: "datos" },
    );
    if (dian.claimed) {
      add({ text: "Quien compra reclamó la factura en la DIAN (evento 031)", source: fuente, state: "frenada", flag: "reclamo", key: "datos" });
    }
    if (dian.holder && nitBase(dian.holder.nit) !== nitBase(payee.nit)) {
      payee = { nit: dian.holder.nit, name: dian.holder.name || `NIT ${dian.holder.nit}` };
      add({
        text: `La factura se endosó: la plata va a su dueño de hoy, ${payee.name}`,
        source: fuente,
        state: "girada",
        flag: "beneficiario",
      });
    }
  }

  return finish();
}

/* ---------- Los giros de antes de la demo ---------- */

/** Los pagos que ya salieron en los datos de ejemplo, como giros. Se sellan en la bitácora la primera vez. */
export function girosHistoricos(pagos: Pago[]): Giro[] {
  return pagos
    .filter((pago) => pago.entrega.paid && pago.entrega.invoice && !pago.rejected)
    .map((pago) => ({
      emergencia: pago.emergencia,
      entrega: pago.entrega.id,
      folio: pago.entrega.folio,
      state: "pagado" as const,
      at: `${pago.entrega.paid}T15:00:00.000Z`,
      amount: pago.entrega.invoice!.total,
      provider: pago.asignacion.provider,
      payee: { nit: pago.provider?.nit ?? pago.asignacion.provider, name: pago.provider?.name ?? "El proveedor" },
      cufe: pago.entrega.invoice!.cufe,
      comprobante: comprobanteDe(pago.entrega.folio),
      flags: [],
      verified: "simulado" as const,
    }))
    .sort((a, b) => a.at.localeCompare(b.at) || a.folio.localeCompare(b.folio));
}

/** El comprobante de la fiduciaria (simulado): sale del folio. */
export const comprobanteDe = (folio: string) => `FID-${folio.replace(/^TL-/, "")}`;

/* ---------- Alertas: lo que se sale de lo común ---------- */

export type AlertaTipo = "doble-pago" | "beneficiario" | "sin-verificar" | "monto-atipico" | "parcial";

export interface Alerta {
  id: string;
  tipo: AlertaTipo;
  chip: string;
  tone: "alerta" | "espera";
  titulo: string;
  detalle: string;
  /** En millones. */
  amount: number;
  at: string;
  folio: string;
  emergencia: EmergenciaId;
}

/** Un giro es atípico si pasa esta cantidad de veces la mediana de los giros anteriores al mismo proveedor. */
export const ATYPICAL_FACTOR = 2.5;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function alertasDeGiros(giros: Giro[], providerName: (nit: string) => string): Alerta[] {
  const alertas: Alerta[] = [];
  const base = (giro: Giro) => ({ amount: giro.amount, at: giro.at, folio: giro.folio, emergencia: giro.emergencia });

  for (const giro of giros) {
    // 1. Alguien intentó girar una factura que ya se había pagado. Se bloqueó, pero hay que saber quién y por qué.
    if (giro.state === "rechazado" && giro.flags.includes("doble-pago")) {
      alertas.push({ ...base(giro), id: `doble-${giro.entrega}`, tipo: "doble-pago", chip: "Doble pago", tone: "alerta", titulo: "Se intentó girar una factura que ya se había pagado", detalle: giro.reason ?? "" });
    }
    if (giro.state !== "pagado") continue;
    // 2. La plata fue a alguien distinto del proveedor: la factura se endosó.
    if (nitBase(giro.payee.nit) !== nitBase(giro.provider)) {
      alertas.push({
        ...base(giro),
        id: `beneficiario-${giro.entrega}`,
        tipo: "beneficiario",
        chip: "Otro beneficiario",
        tone: "espera",
        titulo: `El giro fue a ${giro.payee.name} y no a ${providerName(giro.provider)}`,
        detalle: "La factura se endosó. Conviene confirmar que el endoso sea real.",
      });
    }
    // 3. Salió sin poder verificar la factura en la DIAN.
    if (giro.verified === "sin-verificar") {
      alertas.push({ ...base(giro), id: `sin-verificar-${giro.entrega}`, tipo: "sin-verificar", chip: "Sin verificar", tone: "espera", titulo: "Se giró sin poder consultar la factura en la DIAN", detalle: "Hay que verificarla cuando la consulta vuelva." });
    }
    // 4. Se giró solo una parte porque llegó menos.
    if (giro.flags.includes("parcial")) {
      alertas.push({ ...base(giro), id: `parcial-${giro.entrega}`, tipo: "parcial", chip: "Pago parcial", tone: "espera", titulo: "Se giró solo lo que llegó", detalle: "Lo que falta queda pendiente hasta que se entregue." });
    }
  }

  // 5. Monto atípico: un giro muy por encima de lo que se le suele girar al mismo proveedor.
  const byProvider = new Map<string, Giro[]>();
  for (const giro of giros.filter((item) => item.state === "pagado")) {
    const key = nitBase(giro.provider);
    byProvider.set(key, [...(byProvider.get(key) ?? []), giro]);
  }
  for (const list of byProvider.values()) {
    const sorted = [...list].sort((a, b) => a.at.localeCompare(b.at));
    for (const [index, giro] of sorted.entries()) {
      const before = sorted.slice(0, index).map((item) => item.amount);
      if (before.length < 2) continue;
      const usual = median(before);
      if (giro.amount <= ATYPICAL_FACTOR * usual) continue;
      alertas.push({
        ...base(giro),
        id: `atipico-${giro.entrega}`,
        tipo: "monto-atipico",
        chip: "Monto atípico",
        tone: "espera",
        titulo: `${money(giro.amount)} a ${providerName(giro.provider)}: ${(giro.amount / usual).toLocaleString("es-CO", { maximumFractionDigits: 1 })} veces lo usual`,
        detalle: `La mediana de sus ${before.length} giros anteriores es ${money(usual)}.`,
      });
    }
  }

  return alertas.sort((a, b) => b.at.localeCompare(a.at));
}
