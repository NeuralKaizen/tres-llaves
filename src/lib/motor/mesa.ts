// Lo que se mira al comparar las ofertas de una convocatoria, además de cada oferta por separado: que haya con
// quién comparar, que dos ofertas no vengan calcadas, que un solo proveedor no concentre la emergencia y que, si
// no se escoge la más barata o el precio está en zona amarilla, quede escrito por qué. Funciones puras.

import type { Check } from "@/lib/llaves";
import type { ConvocatoriaVista, OfertaVista, Vista } from "@/lib/vista";

/** Con menos ofertas que estas no hay comparación: se puede asignar, pero dejando la razón. */
export const MIN_OFERTAS = 3;
/** Dos ofertas de proveedores distintos que difieren menos que esto parecen la misma. */
export const UMBRAL_CALCADAS = 0.005;
/** Un proveedor no debería pasar de esta parte de todo lo asignado en la emergencia. */
export const CONCENTRACION_MAX = 0.4;
/** Lo mínimo que debe decir una justificación. */
export const MIN_JUSTIFICACION = 20;

const pct = (value: number) => `${(value * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
const nombre = (oferta: OfertaVista) => oferta.supplier?.name ?? "un proveedor sin inscribir";

/** Las parejas de ofertas casi idénticas: mismo precio por unidad o totales que difieren menos de medio punto. */
export function calcadas(ofertas: OfertaVista[]): [OfertaVista, OfertaVista, number][] {
  const out: [OfertaVista, OfertaVista, number][] = [];
  ofertas.forEach((a, index) => {
    for (const b of ofertas.slice(index + 1)) {
      if (a.provider === b.provider) continue;
      const diff = Math.abs(a.unitPrice - b.unitPrice) / Math.max(a.unitPrice, b.unitPrice);
      if (diff < UMBRAL_CALCADAS) out.push([a, b, diff]);
    }
  });
  return out;
}

/** Las alertas de la mesa completa: no frenan, pero quien asigna tiene que verlas. */
export function alertasDeMesa(convocatoria: ConvocatoriaVista): Check[] {
  const checks: Check[] = [];
  const n = convocatoria.ofertas.length;
  if (n > 0 && n < MIN_OFERTAS) {
    checks.push({
      text: `${n === 1 ? "Solo hay una oferta" : `Solo hay ${n} ofertas`}: con menos de ${MIN_OFERTAS} no hay con qué comparar. Se puede asignar dejando la razón por escrito`,
      source: "Comparación de ofertas",
      state: "espera",
    });
  }
  for (const [a, b, diff] of calcadas(convocatoria.ofertas)) {
    checks.push({
      text:
        diff === 0
          ? `${nombre(a)} y ${nombre(b)} cobran exactamente lo mismo por unidad: puede ser un acuerdo entre proveedores`
          : `Las ofertas de ${nombre(a)} y ${nombre(b)} difieren ${pct(diff)}: son casi idénticas y puede ser un acuerdo entre proveedores`,
      source: "Comparación de ofertas",
      state: "espera",
    });
  }
  return checks;
}

/** Cuánto de lo asignado en la emergencia quedaría en manos de este proveedor si se le asigna esta oferta. */
export function concentracion(view: Vista, oferta: OfertaVista): number {
  const live = view.pagos.filter((pago) => !pago.rejected);
  const total = live.reduce((sum, pago) => sum + pago.entrega.amount, 0) + oferta.amount;
  const suyo = live.filter((pago) => pago.asignacion.provider === oferta.provider).reduce((sum, pago) => sum + pago.entrega.amount, 0) + oferta.amount;
  return total > 0 ? suyo / total : 0;
}

/**
 * Por qué asignar esta oferta pide una justificación escrita. Vacío si no la pide: es la más barata de las que se
 * pueden asignar, su precio está en verde, hay con qué comparar y no concentra la emergencia.
 */
export function razonesParaJustificar(view: Vista, convocatoria: ConvocatoriaVista, oferta: OfertaVista): string[] {
  const razones: string[] = [];
  const asignables = convocatoria.ofertas.filter((item) => item.state !== "frenada");
  const masBarata = asignables[0];
  if (masBarata && masBarata.id !== oferta.id && masBarata.unitPrice < oferta.unitPrice) razones.push(`No es la más barata: ${nombre(masBarata)} cobra menos`);
  if (oferta.checks.some((check) => check.state === "espera" && /justificaci/i.test(check.text))) razones.push("Su precio está entre la referencia y el techo");
  if (convocatoria.ofertas.length < MIN_OFERTAS) razones.push(`Hay menos de ${MIN_OFERTAS} ofertas para comparar`);
  if (calcadas(convocatoria.ofertas).some(([a, b]) => a.id === oferta.id || b.id === oferta.id)) razones.push("Es casi idéntica a otra oferta");
  const parte = concentracion(view, oferta);
  if (parte > CONCENTRACION_MAX) razones.push(`Con esta compra el proveedor tendría ${pct(parte)} de todo lo asignado en la emergencia`);
  return razones;
}
