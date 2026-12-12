"use client";

// El giro en la demo: cuando giran las tres llaves, la plataforma consulta la DIAN, revisa todo otra vez
// (src/lib/giros/revisar.ts) y gira o retiene. Cada giro queda sellado en la bitácora: la huella de cada
// registro incluye la del anterior, así que cambiar uno viejo rompe la cadena desde ahí.

import { useEffect, useMemo } from "react";

import { HOY, type EmergenciaId } from "@/lib/datos";
import { nowIso, readDemo, update, useDemo, type DemoState } from "@/lib/demo";
import { KEYS, money, phaseOf, type KeyId, type KeyStatus } from "@/lib/llaves";
import { allPagos, providersOf, type Pago } from "@/lib/vista";

import { append, type GiroEvent, type Unsealed } from "./cadena";
import type { DianAnswer } from "./dian";
import {
  alertasDeGiros,
  comprobanteDe,
  dianDeLaDemo,
  esDeLaDemo,
  girosHistoricos,
  nitBase,
  revisarGiro,
  type Alerta,
  type Giro,
  type RevisionGiro,
} from "./revisar";

const PLATAFORMA = "La plataforma";

/** Todos los giros: los de antes de la demo (pagos que ya salieron en los datos de ejemplo) y los de la demo. */
export function girosDe(demo: DemoState, pagos: Pago[] = allPagos(demo)): Giro[] {
  const historicos = girosHistoricos(pagos).filter((giro) => !demo.giros[giro.entrega]);
  return [...historicos, ...Object.values(demo.giros)];
}

/* ---------- La DIAN ---------- */

/** La factura en la DIAN justo antes de girar: simulada si es de la demo, por Croma si es una factura real. */
export async function askDian(pago: Pago): Promise<DianAnswer> {
  const invoice = pago.entrega.invoice;
  const nit = pago.provider?.nit ?? pago.asignacion.provider;
  if (!invoice) return { source: "caido", error: "Sin factura" };
  if (esDeLaDemo(invoice)) return dianDeLaDemo(invoice, nit);
  try {
    const response = await fetch("/api/dian", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ cufe: invoice.cufe, nit: nitBase(nit) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { source: "caido", error: `La consulta respondió ${response.status}` };
    return (await response.json()) as DianAnswer;
  } catch (error) {
    return { source: "caido", error: error instanceof Error ? error.message : "Sin respuesta" };
  }
}

/* ---------- La bitácora sellada ---------- */

/** Los giros de antes de la demo, sellados en orden. Se hace una vez: la primera vez o después de reiniciar. */
function conHistoricos(demo: DemoState): GiroEvent[] {
  if (demo.ledger.length > 0) return demo.ledger;
  // Solo los de antes de la demo: los de la demo se sellan cuando pasan.
  return girosHistoricos(allPagos(demo))
    .filter((giro) => !demo.giros[giro.entrega])
    .reduce<GiroEvent[]>(
      (ledger, giro) =>
        append(ledger, {
          at: giro.at,
          giro: giro.folio,
          state: giro.state,
          who: PLATAFORMA,
          what: `Giró ${money(giro.amount)} a ${giro.payee.name}`,
          amount: giro.amount,
          payee: giro.payee.nit,
          cufe: giro.cufe,
        }),
      [],
    );
}

/** Sella un registro al final de la bitácora, en la misma escritura que el cambio que lo produjo. */
const sellar = (demo: DemoState, event: Omit<Unsealed, "seq" | "prev">): GiroEvent[] => append(conHistoricos(demo), event);

/* ---------- Girar ---------- */

const inflight = new Set<string>();

const allTurned = (keys: Record<KeyId, KeyStatus>) => phaseOf(keys) === "pagada";

/**
 * Si las tres llaves de una entrega giraron y la plata no ha salido, revisa todo otra vez y gira o retiene.
 * Los pasos de src/lib/flujos.ts lo llaman después de cada cambio de llaves; si no aplica, no hace nada.
 */
export async function girarSiListo(entregaId: string): Promise<RevisionGiro | null> {
  if (inflight.has(entregaId)) return null;
  const pago = allPagos(readDemo()).find((item) => item.entrega.id === entregaId);
  if (!pago || pago.rejected || pago.entrega.paid || !allTurned(pago.keys)) return null;

  inflight.add(entregaId);
  try {
    const dian = await askDian(pago);
    // Mientras se consultaba la DIAN pudo cambiar algo: se revisa sobre el estado de ahora.
    const demo = readDemo();
    const fresh = allPagos(demo).find((item) => item.entrega.id === entregaId);
    if (!fresh || fresh.rejected || fresh.entrega.paid || !allTurned(fresh.keys)) return null;
    const previo = demo.giros[entregaId];
    const revision = revisarGiro(fresh, {
      giros: girosDe(demo),
      dian,
      liberadas: previo?.liberadas ?? [],
      liberadoPor: previo?.liberadoPor,
    });
    aplicar(fresh, revision);
    return revision;
  } finally {
    inflight.delete(entregaId);
  }
}

function aplicar(pago: Pago, revision: RevisionGiro) {
  const id = pago.entrega.id;
  const at = nowIso();
  const giro: Giro = {
    emergencia: pago.emergencia,
    entrega: id,
    folio: pago.entrega.folio,
    state: revision.state,
    at,
    amount: revision.amount,
    provider: pago.asignacion.provider,
    payee: revision.payee,
    cufe: revision.cufe,
    flags: revision.flags,
    verified: revision.verified,
    ...(revision.state === "pagado" ? { comprobante: comprobanteDe(pago.entrega.folio) } : { reason: revision.reason }),
  };
  const endosada = nitBase(revision.payee.nit) !== nitBase(pago.asignacion.provider);
  const what =
    revision.state === "pagado"
      ? `Giró el pago ${pago.entrega.folio}: ${money(revision.amount)} a ${revision.payee.name}${endosada ? ", dueño de la factura endosada" : ""}`
      : revision.state === "retenido"
        ? `Retuvo el giro del pago ${pago.entrega.folio}: ${revision.reason}`
        : `No puede girar el pago ${pago.entrega.folio}: ${revision.reason}`;

  // Lo que frena se ve en su llave, como cualquier otra revisión: así lo decide una persona en Coordinación.
  const stops = revision.checks.filter((check) => check.state === "frenada");
  const keys: Partial<Record<KeyId, KeyStatus>> = {};
  for (const key of KEYS.map((item) => item.id)) {
    const mine = stops.filter((check) => (check.key ?? "datos") === key);
    if (mine.length === 0) continue;
    keys[key] = {
      state: "frenada",
      checks: [...pago.keys[key].checks, ...mine.map(({ text, source, state }) => ({ text, source: source ? `${source}, antes de girar` : "Antes de girar", state }))],
    };
  }

  update((current) => ({
    ...current,
    giros: { ...current.giros, [id]: giro },
    keys: Object.keys(keys).length ? { ...current.keys, [id]: { ...current.keys[id], ...keys } } : current.keys,
    entregas: revision.state === "pagado" ? { ...current.entregas, [id]: { ...current.entregas[id], paid: HOY } } : current.entregas,
    log: [{ emergencia: pago.emergencia, at, who: PLATAFORMA, what }, ...current.log],
    ledger: sellar(current, { at, giro: pago.entrega.folio, state: revision.state, who: PLATAFORMA, what, amount: revision.amount, payee: revision.payee.nit, cufe: revision.cufe }),
  }));
}

/**
 * Una persona decidió un pago con el giro retenido. Si lo libera, lo que frenó el giro ya está revisado y no vuelve a
 * frenarlo; si lo rechaza, el giro queda rechazado. Lo llama `decidir` en src/lib/flujos.ts antes de cambiar las llaves.
 */
export function decidirGiro(pago: Pago, outcome: "liberado" | "rechazado", who: string, note: string) {
  const previo = readDemo().giros[pago.entrega.id];
  if (!previo || previo.state !== "retenido") return;
  const at = nowIso();
  if (outcome === "liberado") {
    update((current) => ({ ...current, giros: { ...current.giros, [pago.entrega.id]: { ...previo, liberadas: previo.flags, liberadoPor: who } } }));
    return;
  }
  update((current) => ({
    ...current,
    giros: { ...current.giros, [pago.entrega.id]: { ...previo, state: "rechazado", at, reason: note } },
    ledger: sellar(current, { at, giro: previo.folio, state: "rechazado", who, what: `Rechazó el giro del pago ${previo.folio}: ${note}`, amount: previo.amount, payee: previo.payee.nit, cufe: previo.cufe }),
  }));
}

/* ---------- Para las páginas ---------- */

export interface GirosVista {
  giros: Giro[];
  alertas: Alerta[];
  ledger: GiroEvent[];
}

/** Los giros, las alertas y la bitácora sellada. Sella los giros de antes de la demo si hace falta. */
export function useGiros(emergencia?: EmergenciaId): GirosVista {
  const demo = useDemo();
  useEffect(() => {
    if (demo.ledger.length === 0) update((current) => (current.ledger.length > 0 ? current : { ...current, ledger: conHistoricos(current) }));
  }, [demo.ledger.length]);
  return useMemo(() => {
    const providers = providersOf(demo);
    const name = (nit: string) => providers.find((item) => nitBase(item.nit) === nitBase(nit))?.name ?? `NIT ${nit}`;
    const all = girosDe(demo);
    const alertas = alertasDeGiros(all, name);
    const mine = <T extends { emergencia: EmergenciaId }>(items: T[]) => (emergencia ? items.filter((item) => item.emergencia === emergencia) : items);
    return { giros: mine(all).sort((a, b) => b.at.localeCompare(a.at)), alertas: mine(alertas), ledger: demo.ledger };
  }, [demo, emergencia]);
}
