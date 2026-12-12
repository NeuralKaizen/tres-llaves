// Las revisiones antes de comprometer plata: al publicar una convocatoria y al postularse a una.
// Funciones puras: reciben lo que necesitan y devuelven las revisiones, cada una con su fuente.

import { capFor, money, pesos, type Check, type KeyState, type Provider } from "@/lib/llaves";

/** Una oferta salta cuando cobra más de 15 % sobre el precio de referencia. */
export const PRICE_TOLERANCE = 0.15;

const pct = (value: number) => `${Math.round(Math.abs(value) * 100)} %`;

/** La peor de las revisiones: si una frena, frena todo; si una espera, espera. */
export function worst(checks: Check[]): KeyState {
  if (checks.some((check) => check.state === "frenada")) return "frenada";
  if (checks.some((check) => check.state === "espera")) return "espera";
  return "girada";
}

/* ---------- Al postularse ---------- */

export interface OfertaInput {
  unitPrice: number;
  qty: number;
}

export interface OfertaContext {
  provider: Provider | undefined;
  /** Precio de referencia por unidad de la convocatoria, en pesos. */
  refPrice: number;
  unit: string;
  /** Cuánto pide la convocatoria. */
  wanted: number;
  /** Cuándo empezó la emergencia: de ahí sale el tope del proveedor. */
  start: string;
  /** Lo que ya tiene asignado este proveedor en esta emergencia, en millones. */
  alreadyAssigned: number;
}

export function revisarOferta(oferta: OfertaInput, context: OfertaContext): Check[] {
  const { provider } = context;
  const checks: Check[] = [];
  const amount = (oferta.qty * oferta.unitPrice) / 1e6;

  if (!provider) {
    checks.push({ text: "No está inscrito en la plataforma", source: "Inscripción de proveedores", state: "frenada" });
    return checks;
  }

  const flagged = provider.checks.find((check) => check.state === "frenada");
  checks.push(
    provider.status === "validado"
      ? { text: `${provider.name} está validado`, source: "RUES, DIAN y SECOP", state: "girada" }
      : {
          text: `${provider.status === "rechazado" ? "Rechazado" : "En revisión"}${flagged ? `: ${flagged.text.charAt(0).toLowerCase()}${flagged.text.slice(1)}` : ""}`,
          source: flagged?.source ?? "Inscripción de proveedores",
          state: "frenada",
        },
  );

  const diff = oferta.unitPrice / context.refPrice - 1;
  checks.push(
    diff > PRICE_TOLERANCE
      ? {
          text: `Cobra ${pesos(oferta.unitPrice)} por unidad: ${pct(diff)} más que el precio de referencia de ${pesos(context.refPrice)}`,
          source: "Facturas y SECOP",
          state: "frenada",
        }
      : {
          text:
            Math.abs(diff) < 0.01
              ? `${pesos(oferta.unitPrice)} por unidad, igual al precio de referencia`
              : `${pesos(oferta.unitPrice)} por unidad, ${pct(diff)} ${diff > 0 ? "sobre" : "por debajo de"} la referencia`,
          source: "Facturas y SECOP",
          state: "girada",
        },
  );

  const { cap } = capFor(provider, context.start);
  const room = cap - context.alreadyAssigned;
  checks.push(
    amount > room
      ? {
          text: `Pide ${money(amount)} y le quedan ${money(Math.max(room, 0))} de su tope de ${money(cap)} en esta emergencia`,
          source: "Regla del tiempo",
          state: "frenada",
        }
      : { text: `${money(amount)}, dentro de su tope de ${money(cap)}`, source: "Regla del tiempo", state: "girada" },
  );

  if (oferta.qty > context.wanted) {
    checks.push({
      text: `Ofrece ${oferta.qty.toLocaleString("es-CO")} ${context.unit} y la convocatoria pide ${context.wanted.toLocaleString("es-CO")}`,
      state: "frenada",
    });
  }

  return checks;
}

/* ---------- Al publicar una convocatoria ---------- */

export interface ConvocatoriaInput {
  qty: number;
  refPrice: number;
}

export interface ConvocatoriaContext {
  unit: string;
  rubroName: string;
  /** Lo que la necesidad pide, lo ya asignado y lo que ya está en convocatoria. */
  needed: number;
  covered: number;
  open: number;
  /** Quiénes ya cubren esta necesidad. */
  coveredBy: string[];
  /** Cupo libre del rubro y saldo de quien compra, en millones. */
  free: number;
  balance: number;
}

export function revisarConvocatoria(input: ConvocatoriaInput, context: ConvocatoriaContext): Check[] {
  const estimate = (input.qty * input.refPrice) / 1e6;
  const pending = Math.max(context.needed - context.covered - context.open, 0);
  const n = (value: number) => value.toLocaleString("es-CO");
  const checks: Check[] = [];

  checks.push(
    input.qty > pending
      ? {
          text:
            pending === 0
              ? `Esta necesidad ya está cubierta${context.coveredBy.length ? ` por ${context.coveredBy.join(" y ")}` : ""}: comprarla otra vez sería gasto duplicado`
              : `Solo faltan ${n(pending)} ${context.unit}: ya hay ${n(context.covered)} asignados y ${n(context.open)} en convocatoria`,
          source: "Necesidades del territorio",
          state: "frenada",
        }
      : {
          text: `Faltan ${n(pending)} ${context.unit}: nadie más las está comprando`,
          source: "Necesidades del territorio",
          state: "girada",
        },
  );

  checks.push(
    estimate > context.free
      ? {
          text: `${context.rubroName} tiene ${money(Math.max(context.free, 0))} libres y esta compra costaría unos ${money(estimate)}`,
          source: "Cupo dinámico",
          state: "frenada",
        }
      : {
          text: `Costaría unos ${money(estimate)} y ${context.rubroName.toLowerCase()} tiene ${money(context.free)} libres`,
          source: "Cupo dinámico",
          state: "girada",
        },
  );

  checks.push(
    estimate > context.balance
      ? { text: `Tu saldo es de ${money(Math.max(context.balance, 0))}: no alcanza`, source: "Aportes", state: "frenada" }
      : { text: `Tu saldo de ${money(context.balance)} alcanza`, source: "Aportes", state: "girada" },
  );

  return checks;
}
