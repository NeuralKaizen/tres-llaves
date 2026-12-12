// La factura de una entrega: las revisiones antes de girar la llave de Datos y los tres ejemplos de la demo.
// Recrea la lógica de la versión anterior sobre los pagos de la vista. La DIAN está simulada. Si la factura se
// escribe a mano, el CUFE sale del número, como en los datos de ejemplo, así que un número repetido es un CUFE
// repetido. Si se leyó de un PDF (src/app/api/factura), el CUFE y el NIT de quien emite son los del documento, y
// las mismas reglas los revisan: la lectura no decide nada.

import { cufeOf, HOY, type Invoice } from "@/lib/datos";
import { dateShort, number, pesos, type Check, type Provider } from "@/lib/llaves";
import { FUENTE_BASE, refConvocatoria } from "@/lib/motor/precios";
import { baseActual } from "@/lib/motor/precios-vivos";
import { PRICE_TOLERANCE } from "@/lib/revisiones";
import type { Pago } from "@/lib/vista";

export interface FacturaInput {
  number: string;
  /** AAAA-MM-DD */
  date: string;
  qty: number;
  /** En pesos. */
  unitPrice: number;
  /** El CUFE impreso en el PDF, si la factura se leyó de uno. */
  cufe?: string;
  /** El NIT de quien emite según el PDF, solo dígitos y sin dígito de verificación. */
  nitEmisor?: string;
}

/** Un CUFE es un SHA-384: 96 caracteres hexadecimales. */
const CUFE_VALIDO = /^[0-9a-f]{96}$/;

const nueveDigitos = (nit: string) => nit.replace(/\D/g, "").slice(0, 9);

export const normalizarNumero = (value: string) => value.trim().toUpperCase().replace(/\s+/g, "");

/** Lo que se guarda en la entrega: el CUFE se genera del número (simulado) y el total va en millones. */
export function facturaDe(input: FacturaInput): Invoice {
  const number = normalizarNumero(input.number);
  return { number, cufe: input.cufe || cufeOf(number), date: input.date, total: (input.qty * input.unitPrice) / 1e6, unitPrice: input.unitPrice };
}

/** La palabra para una unidad: "Kit de agua potable" → "kit". */
export const unidadDe = (pago: Pago) => pago.asignacion.item.split(" ")[0].toLowerCase();

// Con espacio duro para que "38 %" no se parta entre líneas.
const pct = (value: number) => `${Math.round(Math.abs(value) * 100)}\u00a0%`;

/** La mediana del precio pactado para el mismo ítem en la misma emergencia, y entre cuántos proveedores. */
export function medianaDe(pago: Pago, pagos: Pago[]): { median: number; providers: number } {
  const same = new Map<string, Pago>();
  for (const item of pagos) {
    if (item.emergencia === pago.emergencia && item.asignacion.item === pago.asignacion.item) same.set(item.asignacion.id, item);
  }
  const prices = [...same.values()].map((item) => item.asignacion.unitPrice).sort((a, b) => a - b);
  const providers = new Set([...same.values()].map((item) => item.asignacion.provider)).size;
  if (prices.length === 0) return { median: pago.asignacion.unitPrice, providers: 1 };
  const mid = Math.floor(prices.length / 2);
  return { median: prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2, providers };
}

/** El pago donde ya se cobró esta factura: otra entrega cuya llave de Datos giró con el mismo CUFE. */
export function cobradaEn(cufe: string, pago: Pago, pagos: Pago[]): Pago | undefined {
  return pagos.find(
    (item) => item.entrega.id !== pago.entrega.id && item.entrega.invoice?.cufe === cufe && item.keys.datos.state === "girada",
  );
}

/**
 * Las revisiones de una factura antes de girar la llave de Datos: el proveedor está validado, la DIAN la
 * reconoce, nadie la ha cobrado, el precio no pasa de lo pactado ni de la mediana y la cantidad cuadra.
 * Los textos son neutros porque se ven también en la página pública del pago.
 */
export function revisarFactura(input: FacturaInput, pago: Pago, provider: Provider | undefined, pagos: Pago[]): Check[] {
  return revisarPorParte(input, pago, provider, pagos).map((item) => item.check);
}

/** La parte de la factura que mira cada revisión: así la lupa resalta lo que se está revisando. */
export type ParteFactura = "emisor" | "numero" | "cufe" | "precio" | "cantidad";

export interface RevisionFactura {
  part: ParteFactura;
  check: Check;
}

/** Las mismas revisiones de `revisarFactura`, cada una con la parte de la factura que revisa. */
export function revisarPorParte(input: FacturaInput, pago: Pago, provider: Provider | undefined, pagos: Pago[]): RevisionFactura[] {
  const invoice = facturaDe(input);
  const unidad = unidadDe(pago);
  const pactado = pago.asignacion.unitPrice;
  const units = pago.asignacion.unit;
  const out: RevisionFactura[] = [];
  const add = (part: ParteFactura, check: Check) => out.push({ part, check });

  // Quién factura: el proveedor de la asignación, validado. Si la factura vino en PDF, su NIT tiene que ser el mismo.
  const otroEmisor = Boolean(provider && input.nitEmisor && nueveDigitos(input.nitEmisor) !== nueveDigitos(provider.nit));
  add(
    "emisor",
    provider?.status !== "validado"
      ? { text: `${provider?.name ?? "El proveedor"} no está validado: lo revisa una persona`, source: "Inscripción de proveedores", state: "frenada" }
      : otroEmisor
        ? { text: `La factura la emite el NIT ${input.nitEmisor} y la entrega se asignó a ${provider.name}, NIT ${provider.nit}`, source: "Factura en PDF", state: "frenada" }
        : { text: input.nitEmisor ? "Proveedor validado, y el NIT de la factura es el suyo" : "Proveedor validado", source: "RUES, DIAN y SECOP", state: "girada" },
  );

  // 1. La DIAN la reconoce: en la demo basta con un número con letras y dígitos y una fecha que no sea futura.
  const wellFormed = /^[A-Z]{1,4}-?\d{2,8}$/.test(invoice.number);
  add(
    "numero",
    !wellFormed
      ? { text: `La DIAN no reconoce el número ${invoice.number || "vacío"}: debe ser como FE-2291`, source: "DIAN (simulado)", state: "frenada" }
      : input.date > HOY
        ? { text: `La factura ${invoice.number} tiene fecha posterior a hoy`, source: "DIAN (simulado)", state: "frenada" }
        : input.cufe !== undefined && !CUFE_VALIDO.test(input.cufe)
          ? { text: `El CUFE de la factura ${invoice.number} no tiene los 96 caracteres que exige la DIAN`, source: "DIAN (simulado)", state: "frenada" }
          : input.cufe?.startsWith("dead")
            ? { text: `La DIAN no encuentra el CUFE de la factura ${invoice.number}`, source: "DIAN (simulado)", state: "frenada" }
        : { text: `La DIAN reconoce la factura ${invoice.number} de ${provider?.name ?? "el proveedor"}`, source: "DIAN (simulado)", state: "girada" },
  );

  // 2. Única: su CUFE no se ha cobrado en ningún pago de ninguna emergencia.
  const before = cobradaEn(invoice.cufe, pago, pagos);
  add(
    "cufe",
    before
      ? {
          text: `La factura ${invoice.number} ya se cobró el ${dateShort(before.entrega.invoice?.date ?? before.asignacion.date)} en el pago ${before.entrega.folio}${before.municipio ? ` de ${before.municipio.name}` : ""}`,
          source: "Facturas de la plataforma",
          state: "frenada",
        }
      : { text: `Factura ${invoice.number} única: su CUFE no se había cobrado`, source: "Facturas de la plataforma", state: "girada" },
  );

  // 3. Lo pactado en la asignación.
  const overDeal = input.unitPrice / pactado - 1;
  add(
    "precio",
    overDeal > 0.0001
      ? { text: `Cobra ${pesos(input.unitPrice)} por ${unidad} y lo pactado fue ${pesos(pactado)}: ${pct(overDeal)} más`, source: "Asignación firmada", state: "frenada" }
      : {
          text: Math.abs(overDeal) < 0.0001 ? `${pesos(input.unitPrice)} por ${unidad}, lo pactado` : `${pesos(input.unitPrice)} por ${unidad}, menos de lo pactado`,
          source: "Asignación firmada",
          state: "girada",
        },
  );

  // 4. La referencia: la base de precios si cubre el producto; si no, la mediana de lo que se paga por lo mismo
  // en la emergencia.
  const { median, providers } = medianaDe(pago, pagos);
  const base = baseActual();
  const ref = refConvocatoria(base.rows, pago.asignacion.item, pago.municipio?.department ?? "Nacional", median, PRICE_TOLERANCE);
  const overMedian = input.unitPrice / median - 1;
  const overRef = input.unitPrice / ref.price - 1;
  const among = providers > 1 ? ` de ${providers} proveedores` : "";
  add(
    "precio",
    ref.origen === "base"
      ? input.unitPrice > ref.techo
        ? { text: `Cobra ${pct(overRef)} más que la referencia de ${pesos(ref.price)}, por encima del techo de ${pesos(ref.techo)}`, source: FUENTE_BASE[base.origen], state: "frenada" }
        : {
            text:
              Math.abs(overRef) < 0.01
                ? `Igual a la referencia de la base de precios: ${pesos(ref.price)} por ${unidad}`
                : overRef < 0
                  ? `${pct(overRef)} por debajo de la referencia de ${pesos(ref.price)}`
                  : `${pct(overRef)} sobre la referencia de ${pesos(ref.price)}, bajo el techo de ${pesos(ref.techo)}`,
            source: FUENTE_BASE[base.origen],
            state: "girada",
          }
      : overMedian > PRICE_TOLERANCE
      ? { text: `Cobra ${pct(overMedian)} más que la mediana${among}, que es ${pesos(median)}`, source: "Facturas y SECOP", state: "frenada" }
      : {
          text:
            Math.abs(overMedian) < 0.01
              ? `Igual a la mediana${among}: ${pesos(median)} por ${unidad}`
              : overMedian < 0
                ? `${pct(overMedian)} por debajo de la mediana${among}, que es ${pesos(median)}`
                : `${pct(overMedian)} sobre la mediana${among}, dentro del margen de ${pct(PRICE_TOLERANCE)}`,
          source: "Facturas y SECOP",
          state: "girada",
        },
  );

  // 5. La cantidad: nunca se factura más de lo que tiene la entrega.
  add(
    "cantidad",
    input.qty > pago.entrega.qty
      ? { text: `Factura ${number(input.qty)} ${units} y la entrega es de ${number(pago.entrega.qty)}`, source: "Cuadre de la asignación", state: "frenada" }
      : {
          text: input.qty === pago.entrega.qty ? `${number(input.qty)} ${units}, los mismos de la entrega` : `${number(input.qty)} de los ${number(pago.entrega.qty)} ${units} de la entrega`,
          source: "Cuadre de la asignación",
          state: "girada",
        },
  );

  return out;
}

/* ---------- Los tres ejemplos de un clic ---------- */

export interface EjemploFactura {
  id: "correcta" | "repetida" | "sobrecosto";
  label: string;
  input: FacturaInput;
}

/** El prefijo de las facturas de un proveedor: el de las que ya cargó, o sus iniciales. */
function prefijoDe(provider: Provider | undefined, mine: Pago[]): string {
  const seen = mine.map((pago) => pago.entrega.invoice?.number.match(/^([A-Z]+)-/)?.[1]).find(Boolean);
  if (seen) return seen;
  const initials = (provider?.name ?? "FE")
    .replace(/S\.A\.S\.|\b(de|del|la|las|los|y)\b/gi, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
  return initials || "FE";
}

/**
 * La correcta (DA-3051 para la Droguería Andágueda: el primer número libre desde 3051 con su prefijo), una
 * repetida (FE-2207, que ya se cobró en Tadó) y una con sobrecosto (FE-2291, 38 % sobre lo pactado).
 */
export function ejemplosDeFactura(pago: Pago, provider: Provider | undefined, pagos: Pago[]): EjemploFactura[] {
  const prefix = prefijoDe(provider, pagos.filter((item) => item.asignacion.provider === pago.asignacion.provider));
  const used = new Set(pagos.flatMap((item) => (item.entrega.invoice ? [item.entrega.invoice.number] : [])));
  let n = 3051;
  while (used.has(`${prefix}-${n}`)) n += 1;
  const base = { date: HOY, qty: pago.entrega.qty, unitPrice: pago.asignacion.unitPrice };
  return [
    { id: "correcta", label: "correcta", input: { ...base, number: `${prefix}-${n}` } },
    { id: "repetida", label: "repetida", input: { ...base, number: "FE-2207" } },
    { id: "sobrecosto", label: "con sobrecosto", input: { ...base, number: "FE-2291", unitPrice: Math.round((pago.asignacion.unitPrice * 1.38) / 100) * 100 } },
  ];
}
