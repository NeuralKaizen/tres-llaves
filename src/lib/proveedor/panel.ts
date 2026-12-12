// Lo que el panel del proveedor deriva de la vista: sus entregas y qué le falta a cada una para girarse, en
// palabras; sus totales; las convocatorias de sus rubros y lo que pasó con sus ofertas. Funciones puras.

import { EMERGENCIAS, type Asignacion, type EmergenciaId } from "@/lib/datos";
import type { DemoState } from "@/lib/demo";
import { dateShort, KEYS, number, pesos, type KeyId, type Phase, type Provider } from "@/lib/llaves";
import { PRICE_TOLERANCE } from "@/lib/revisiones";
import { vistaOf, type ConvocatoriaVista, type OfertaVista, type Pago, type Vista } from "@/lib/vista";

import { cobradaEn, medianaDe, unidadDe } from "./facturas";

/* ---------- Entregas ---------- */

/** Las entregas de un proveedor en la emergencia que se ve. */
export const misPagos = (view: Vista, nit: string | undefined) => (nit ? view.pagos.filter((pago) => pago.provider?.nit === nit) : []);

/** Si la entrega espera la factura del proveedor: es lo único que depende de él. */
export const esperaFactura = (pago: Pago) => !pago.rejected && pago.keys.datos.state === "espera" && !pago.entrega.invoice;

export interface Estado {
  phase: Phase;
  rejected: boolean;
  /** Lo que falta o lo que pasó, en una frase para el proveedor. */
  text: string;
  /** Qué sigue, si algo sigue. */
  next?: string;
  /** Si el siguiente paso es del proveedor. */
  tuyo: boolean;
}

const lower = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
const juntaDe = (pago: Pago) => `la junta de ${pago.municipio?.name ?? "la comunidad"}`;

/** Lo que falta para girar las llaves que esperan, en una frase: "la junta de Tadó confirme que llegó". */
function faltaPara(pago: Pago, ids: KeyId[]): string {
  const parts = ids.map((id) =>
    id === "cupo" ? `${pago.buyer} firme la asignación` : id === "datos" ? "subas la factura" : `${juntaDe(pago)} confirme que llegó`,
  );
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}` : parts[0];
}

/** Qué frenó una entrega, en segunda persona y con cifras: "cobraste $27.600 por kit, 38 % sobre la mediana". */
export function motivoFrenado(pago: Pago, pagos: Pago[]): string {
  for (const key of KEYS) {
    const status = pago.keys[key.id];
    if (status.state !== "frenada") continue;
    const invoice = pago.entrega.invoice;
    if (key.id === "datos" && invoice) {
      const before = cobradaEn(invoice.cufe, pago, pagos);
      if (before) return `tu factura ${invoice.number} ya se había cobrado en el pago ${before.entrega.folio}`;
      const { median } = medianaDe(pago, pagos);
      if (invoice.unitPrice > pago.asignacion.unitPrice || invoice.unitPrice / median - 1 > PRICE_TOLERANCE) {
        const over = Math.round((invoice.unitPrice / median - 1) * 100);
        return over > 0
          ? `cobraste ${pesos(invoice.unitPrice)} por ${unidadDe(pago)}, ${over} % sobre la mediana`
          : `cobraste ${pesos(invoice.unitPrice)} por ${unidadDe(pago)} y lo pactado fue ${pesos(pago.asignacion.unitPrice)}`;
      }
    }
    if (key.id === "recibido" && pago.entrega.received) {
      const { qty } = pago.entrega.received;
      return `${juntaDe(pago)} dice que llegaron ${number(qty)} de ${number(pago.entrega.qty)} ${pago.asignacion.unit}`;
    }
    const check = status.checks.find((item) => item.state === "frenada");
    if (check) return lower(check.text);
  }
  return "una regla la detuvo";
}

/** En qué va una entrega y qué le falta, dicho para el proveedor. Nunca menciona el código de recibido. */
export function estadoDe(pago: Pago, pagos: Pago[]): Estado {
  const base = { phase: pago.phase, rejected: pago.rejected };
  if (pago.rejected) {
    return { ...base, text: `Rechazada: ${lower(pago.entrega.decision?.note ?? "una persona no la aprobó")}`, next: "No se gira; la plata vuelve a la caja.", tuyo: false };
  }
  if (pago.phase === "pagada") {
    return { ...base, text: pago.entrega.paid ? `Te giraron el ${dateShort(pago.entrega.paid)}` : "Ya te giraron", tuyo: false };
  }
  const waiting = KEYS.filter((key) => pago.keys[key.id].state === "espera").map((key) => key.id);
  if (pago.phase === "frenada") {
    return {
      ...base,
      text: `Frenada: ${motivoFrenado(pago, pagos)}`,
      next: waiting.length === 0 ? "Coordinación decide; si la libera, se gira ese día." : `Coordinación decide. Si la libera, falta que ${faltaPara(pago, waiting)}.`,
      tuyo: false,
    };
  }
  if (esperaFactura(pago)) {
    const rest = waiting.filter((id) => id !== "datos");
    return {
      ...base,
      text: "Sube la factura",
      next: rest.length ? `Sin factura no gira la llave de Datos. Después falta que ${faltaPara(pago, rest)}.` : "Sin factura no gira la llave de Datos.",
      tuyo: true,
    };
  }
  return { ...base, text: `Te pagan cuando ${faltaPara(pago, waiting)}`, tuyo: false };
}

export interface Resumen {
  girado: number;
  espera: number;
  frenado: number;
  /** Cuántas entregas hay en cada estado. */
  n: { girado: number; espera: number; frenado: number };
}

const sum = (pagos: Pago[]) => pagos.reduce((total, pago) => total + pago.entrega.amount, 0);

/** Cuánto ya te giraron, cuánto espera una llave y cuánto está frenado. Lo rechazado no cuenta. */
export function resumenDe(pagos: Pago[]): Resumen {
  const live = pagos.filter((pago) => !pago.rejected);
  const by = (phase: Phase) => live.filter((pago) => pago.phase === phase);
  return {
    girado: sum(by("pagada")),
    espera: sum(by("espera")),
    frenado: sum(by("frenada")),
    n: { girado: by("pagada").length, espera: by("espera").length, frenado: by("frenada").length },
  };
}

/* ---------- Convocatorias ---------- */

/** Las convocatorias abiertas: primero las de tus rubros, las que cierran antes arriba. */
export function convocatoriasAbiertas(view: Vista, provider: Provider | undefined) {
  const open = view.convocatorias.filter((item) => item.status === "abierta").sort((a, b) => a.closes.localeCompare(b.closes));
  const mine = (item: ConvocatoriaVista) => Boolean(provider && item.rubro && provider.rubros.includes(item.rubro));
  return { mias: open.filter(mine), otras: open.filter((item) => !mine(item)) };
}

/** Una convocatoria en cualquier emergencia, con la emergencia a la que pertenece. */
export function buscarConvocatoria(demo: DemoState, id: string): { emergencia: EmergenciaId; convocatoria: ConvocatoriaVista } | undefined {
  for (const emergencia of EMERGENCIAS) {
    const convocatoria = vistaOf(emergencia.id, demo).convocatorias.find((item) => item.id === id);
    if (convocatoria) return { emergencia: emergencia.id, convocatoria };
  }
  return undefined;
}

/** El id de la oferta de un proveedor a una convocatoria: si se postula otra vez, reemplaza la anterior. */
export const ofertaId = (convocatoria: string, nit: string) => `of-${convocatoria}-${nit.replace(/\D/g, "")}`;

/* ---------- Postulaciones ---------- */

export type EstadoPostulacion = "abierta" | "asignada" | "perdida" | "cerrada";

export interface Postulacion {
  oferta: OfertaVista;
  convocatoria: ConvocatoriaVista;
  estado: EstadoPostulacion;
  /** La asignación que resultó, si la convocatoria ya se asignó. */
  asignacion?: Asignacion;
  /** La oferta que ganó, cuando no fue la tuya. */
  ganadora?: OfertaVista;
  /** A quién se la asignaron, cuando no fue a ti. */
  ganador?: string;
  /** Los pagos que salieron de tu oferta, cuando te la asignaron. */
  pagos: Pago[];
}

/** Tus ofertas en la emergencia que se ve (las de la demo y las de ejemplo con tu NIT) y qué pasó con cada una. */
export function misPostulaciones(view: Vista, nit: string | undefined): Postulacion[] {
  if (!nit) return [];
  return view.convocatorias
    .flatMap((convocatoria) =>
      convocatoria.ofertas
        .filter((oferta) => oferta.provider === nit)
        .map((oferta): Postulacion => {
          if (convocatoria.status === "abierta") return { oferta, convocatoria, estado: "abierta", pagos: [] };
          const asignacion = view.asignaciones.find((item) => item.convocatoria === convocatoria.id);
          if (!asignacion) return { oferta, convocatoria, estado: "cerrada", pagos: [] };
          if (asignacion.provider === nit) {
            return { oferta, convocatoria, estado: "asignada", asignacion, pagos: view.pagos.filter((pago) => pago.asignacion.id === asignacion.id) };
          }
          const ganadora = convocatoria.ofertas.find((item) => item.provider === asignacion.provider);
          return {
            oferta,
            convocatoria,
            estado: "perdida",
            asignacion,
            ganadora,
            ganador: ganadora?.supplier?.name ?? view.pagos.find((pago) => pago.asignacion.id === asignacion.id)?.provider?.name ?? "otro proveedor",
            pagos: [],
          };
        }),
    )
    .sort((a, b) => b.oferta.date.localeCompare(a.oferta.date));
}

/** Lo que ya te asignaron en la emergencia, con sus entregas: sale de tus ofertas ganadas y de las asignaciones de ejemplo. */
export function misAsignaciones(view: Vista, nit: string | undefined): { asignacion: Asignacion; pagos: Pago[] }[] {
  if (!nit) return [];
  return view.asignaciones
    .filter((asignacion) => asignacion.provider === nit)
    .map((asignacion) => ({ asignacion, pagos: view.pagos.filter((pago) => pago.asignacion.id === asignacion.id) }))
    .sort((a, b) => b.asignacion.date.localeCompare(a.asignacion.date));
}
