"use client";

// Los pasos que mueven un pago: asignar una oferta, aprobar el cupo, cargar la factura, confirmar el recibido
// y decidir un pago frenado. Cada uno cambia las llaves y deja la línea en la bitácora; si ya giraron las
// tres, `girarSiListo` revisa el giro y lo hace (src/lib/giros/flujo.ts).

import { useMemo } from "react";

import { findAccount, type Account } from "@/lib/cuentas";
import { HOY, type Asignacion, type EmergenciaId, type Invoice } from "@/lib/datos";
import { update, useDemo, nowIso, type DemoState, type EntregaPatch } from "@/lib/demo";
import { decidirGiro, girarSiListo } from "@/lib/giros/flujo";
import { KEYS, money, rubroName, type Check, type KeyId, type KeyStatus } from "@/lib/llaves";
import { usePrecios } from "@/lib/motor/precios-vivos";
import { worst } from "@/lib/revisiones";
import { findProvider, nextFolio, vistaOf, type ConvocatoriaVista, type OfertaVista, type Pago, type Vista } from "@/lib/vista";

/* ---------- Hooks ---------- */

/** La vista en vivo de una emergencia. */
export function useVista(id: EmergenciaId): Vista {
  const demo = useDemo();
  // La base de precios llega de ClickHouse después del primer render: la vista se recalcula cuando llega.
  const base = usePrecios();
  return useMemo(() => vistaOf(id, demo, base), [id, demo, base]);
}

/** Quién entró, si alguien entró. */
export function useSession(): { account: Account | undefined; nit: string | undefined; demo: DemoState } {
  const demo = useDemo();
  const account = demo.session ? findAccount(demo.session.account) : undefined;
  return { account, nit: demo.session?.nit ?? account?.nit, demo };
}

/* ---------- Cambiar llaves en una sola escritura ---------- */

function applyKeys(
  current: DemoState,
  pago: Pago,
  keys: Partial<Record<KeyId, KeyStatus>>,
  patch: EntregaPatch,
  log: { who: string; what: string },
): DemoState {
  // Si con esto giran las tres llaves, la plata todavía no sale: después de este cambio, `girarSiListo`
  // revisa todo otra vez (DIAN incluida) y gira o retiene. Ver src/lib/giros/flujo.ts.
  const id = pago.entrega.id;
  return {
    ...current,
    keys: { ...current.keys, [id]: { ...current.keys[id], ...keys } },
    entregas: { ...current.entregas, [id]: { ...current.entregas[id], ...patch } },
    log: [{ emergencia: pago.emergencia, at: nowIso(), ...log }, ...current.log],
  };
}

const ok = (text: string, source?: string): Check => ({ text, source, state: "girada" });

/* ---------- Quien compra ---------- */

/** Aprueba el cupo de una entrega que esperaba la firma del ordenador del gasto. */
export function aprobarCupo(pago: Pago, who: string) {
  update((current) =>
    applyKeys(
      current,
      pago,
      {
        cupo: {
          state: "girada",
          checks: [ok(`Había cupo en ${rubroName(pago.asignacion.rubro).toLowerCase()}`, "Cupo dinámico"), ok(`${who} aprobó la asignación hoy`, "Firma del ordenador del gasto")],
        },
      },
      {},
      { who, what: `Aprobó el cupo del pago ${pago.entrega.folio}` },
    ),
  );
  void girarSiListo(pago.entrega.id);
}

/**
 * Asigna una convocatoria a una oferta: crea la asignación con dos entregas (una si es pequeña), gira la
 * llave de Cupo y deja Datos y Recibido esperando.
 */
export function asignarOferta(view: Vista, convocatoria: ConvocatoriaVista, oferta: OfertaVista, who: string, motivo?: string): Asignacion | null {
  const necesidad = convocatoria.necesidadVista;
  if (!necesidad || !convocatoria.rubro) return null;
  // La llave de Cupo no gira sin tope libre en el rubro ni saldo de quien compra, venga de donde venga la llamada
  const rubro = view.rubros.find((item) => item.id === convocatoria.rubro);
  const buyer = view.actores.find((item) => item.actor.id === convocatoria.buyer);
  if (!rubro || rubro.blocked || oferta.amount > rubro.free) return null;
  if (buyer && oferta.amount > buyer.balance) return null;
  const parts = oferta.qty >= 1000 ? 2 : 1;
  const { seq, folio } = nextFolio(view);
  const id = `${convocatoria.id}-asignada`;
  const asignacion: Asignacion & { emergencia: EmergenciaId } = {
    emergencia: view.emergencia.id,
    id,
    title: `${convocatoria.unit.charAt(0).toUpperCase()}${convocatoria.unit.slice(1)} para ${necesidad.municipioName}`,
    buyer: convocatoria.buyer,
    municipio: necesidad.municipio,
    rubro: convocatoria.rubro,
    necesidad: necesidad.id,
    convocatoria: convocatoria.id,
    provider: oferta.provider,
    item: convocatoria.item,
    unit: convocatoria.unit,
    unitPrice: oferta.unitPrice,
    date: HOY,
    entregas: Array.from({ length: parts }, (_, index) => {
      const qty = index === parts - 1 ? oferta.qty - Math.floor(oferta.qty / parts) * (parts - 1) : Math.floor(oferta.qty / parts);
      return {
        id: `${id}-${index + 1}`,
        folio: folio(seq + index),
        n: index + 1,
        qty,
        amount: (qty * oferta.unitPrice) / 1e6,
        code: String(5000 + ((seq + index) * 37) % 4000),
        keys: {
          cupo: {
            state: "girada",
            checks: [
              ok("Había cupo en el rubro", "Cupo dinámico"),
              ok(`${who} aprobó la asignación hoy`, "Firma del ordenador del gasto"),
              ...(motivo ? [ok(`Justificó la asignación: ${motivo}`, "Comparación de ofertas")] : []),
            ],
          },
          datos: { state: "espera", checks: [ok("Proveedor validado", "RUES, DIAN y SECOP"), { text: "La factura electrónica no ha llegado", state: "espera" }] },
          recibido: { state: "espera", checks: [{ text: "La entrega no ha llegado", state: "espera" }] },
        },
      };
    }),
  };
  update((current) => ({
    ...current,
    asignaciones: [asignacion, ...current.asignaciones],
    closed: [...current.closed, convocatoria.id],
    convocatorias: current.convocatorias.map((item) => (item.id === convocatoria.id ? { ...item, status: "asignada" as const } : item)),
    log: [
      {
        emergencia: view.emergencia.id,
        at: nowIso(),
        who,
        what: `Asignó ${oferta.qty.toLocaleString("es-CO")} ${convocatoria.unit} para ${necesidad.municipioName} a ${oferta.supplier?.name ?? "el proveedor"}: ${money(oferta.amount)}${motivo ? `. Justificación: ${motivo}` : ""}`,
      },
      ...current.log,
    ],
  }));
  return asignacion;
}

/* ---------- Proveedor ---------- */

/** Registra la factura de una entrega con el resultado de sus revisiones: si todas pasan, gira la llave de Datos. */
export function registrarFactura(pago: Pago, invoice: Invoice, checks: Check[], who: string) {
  const state = worst(checks);
  update((current) =>
    applyKeys(
      current,
      pago,
      { datos: { state, checks } },
      { invoice },
      {
        who,
        what:
          state === "girada"
            ? `Cargó la factura ${invoice.number} del pago ${pago.entrega.folio}: giró la llave de Datos`
            : `Cargó la factura ${invoice.number} del pago ${pago.entrega.folio}: la plataforma la frenó`,
      },
    ),
  );
  void girarSiListo(pago.entrega.id);
}

/* ---------- Comunidad ---------- */

/** La junta confirma cuánto llegó. Si llegó todo, gira Recibido; si llegó menos, lo frena. */
export function confirmarRecibido(pago: Pago, qty: number, note?: string) {
  const by = `La junta de acción comunal de ${pago.municipio?.name ?? "la comunidad"}`;
  const complete = qty >= pago.entrega.qty;
  const n = (value: number) => value.toLocaleString("es-CO");
  const status: KeyStatus = complete
    ? { state: "girada", checks: [ok(`${by} confirmó ${n(qty)} ${pago.asignacion.unit}`, "Código por SMS")] }
    : {
        state: "frenada",
        checks: [
          { text: `«Llegaron ${n(qty)} ${pago.asignacion.unit}, faltan ${n(pago.entrega.qty - qty)}»${note ? `. ${note}` : ""}`, source: `Mensaje de ${by.charAt(0).toLowerCase()}${by.slice(1)}`, state: "frenada" },
        ],
      };
  update((current) =>
    applyKeys(
      current,
      pago,
      { recibido: status },
      { received: { date: HOY, qty, by } },
      {
        who: by,
        what: complete
          ? `Confirmó que llegaron ${n(qty)} ${pago.asignacion.unit} del pago ${pago.entrega.folio}`
          : `Reportó que llegaron ${n(qty)} de ${n(pago.entrega.qty)} ${pago.asignacion.unit}: el pago ${pago.entrega.folio} quedó frenado`,
      },
    ),
  );
  void girarSiListo(pago.entrega.id);
}

/* ---------- Coordinación ---------- */

/** Tras los dos puntos va minúscula, salvo que la nota empiece con una sigla (DIAN, RUES). */
const afterColon = (note: string) => (/^\p{Lu}\p{Ll}/u.test(note) ? note.charAt(0).toLowerCase() + note.slice(1) : note);

/** Una persona decide un pago frenado: lo libera (giran las llaves frenadas) o lo rechaza. */
export function decidir(pago: Pago, outcome: "liberado" | "rechazado", raw: string, who = "Coordinación de la emergencia") {
  const note = afterColon(raw.trim());
  // Si lo que frenó fue la revisión de antes de girar, la decisión también cuenta para el giro.
  decidirGiro(pago, outcome, who, note);
  if (outcome === "rechazado") {
    update((current) => ({
      ...current,
      entregas: { ...current.entregas, [pago.entrega.id]: { ...current.entregas[pago.entrega.id], decision: { outcome, by: who, date: HOY, note } } },
      log: [{ emergencia: pago.emergencia, at: nowIso(), who, what: `Rechazó el pago ${pago.entrega.folio}: ${note}` }, ...current.log],
    }));
    return;
  }
  const freed = Object.fromEntries(
    KEYS.filter((key) => pago.keys[key.id].state === "frenada").map((key) => [
      key.id,
      { state: "girada" as const, checks: [...pago.keys[key.id].checks, ok(`${who} lo liberó: ${note}`, "Decisión de una persona")] },
    ]),
  ) as Partial<Record<KeyId, KeyStatus>>;
  update((current) =>
    applyKeys(current, pago, freed, { decision: { outcome, by: who, date: HOY, note } }, { who, what: `Liberó el pago ${pago.entrega.folio}: ${note}` }),
  );
  void girarSiListo(pago.entrega.id);
}

/** Busca un pago por el código del SMS en todas las emergencias. */
export function findByCode(pagos: Pago[], code: string): Pago | undefined {
  const clean = code.replace(/\D/g, "");
  return pagos.find((pago) => pago.entrega.code === clean);
}

export { findProvider };
