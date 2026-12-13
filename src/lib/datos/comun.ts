// Actores, proveedores y ayudas para armar los datos de ejemplo. Todo es inventado salvo el contexto
// de cada emergencia; RUES y DIAN están simulados, como pide el reto.

import { addDays, dateShort, pesos, rubroName, type Check, type KeyStatus, type Provider, type RubroId } from "@/lib/llaves";

import type { Actor, Asignacion, Entrega, Invoice } from "./tipos";

export const ACTORS: Actor[] = [
  { id: "fondo", name: "Fondo nacional de la emergencia", kind: "Público" },
  { id: "gobernacion-choco", name: "Gobernación del Chocó", kind: "Público" },
  { id: "gobernacion-sucre", name: "Gobernación de Sucre", kind: "Público" },
  { id: "cooperacion", name: "Cooperación internacional", kind: "Cooperación" },
  { id: "fundacion-pacifico", name: "Fundación Manos del Pacífico", kind: "ONG" },
  { id: "fundacion-agua-viva", name: "Fundación Agua Viva", kind: "ONG" },
  { id: "empresas", name: "Alianza Empresarial por el Chocó", kind: "Privado" },
  { id: "personas", name: "Donaciones de personas", kind: "Personas" },
];

export const findActor = (id: string) => ACTORS.find((actor) => actor.id === id);
export const actorName = (id: string) => findActor(id)?.name ?? id;

/* ---------- Proveedores ---------- */

const validChecks = (since: string, what: string): Check[] => [
  { text: `Matrícula activa desde ${since}`, source: "RUES (simulado)", state: "girada" },
  { text: "RUT activo, la actividad coincide con lo que vende", source: "DIAN (simulado)", state: "girada" },
  { text: "Beneficiarios finales declarados", source: "Formulario de inscripción", state: "girada" },
  { text: `Ha vendido ${what} al Estado antes`, source: "SECOP", state: "girada" },
  { text: "Sin multas, sanciones ni fallos fiscales", source: "Contraloría y Procuraduría", state: "girada" },
  { text: "¿Lo que vende tiene relación con su actividad? 97 % sí", source: "Jev", state: "girada" },
];

const valid = (
  nit: string,
  name: string,
  sells: string,
  rubros: Provider["rubros"],
  founded: string,
  registered: string,
  what: string,
): Provider => ({ nit, name, sells, rubros, founded, registered, status: "validado", checks: validChecks(founded.slice(0, 4), what) });

/** Una persona inventada que representa a dos empresas: así se ve el cruce de dueños. */
export const REP_DE_EJEMPLO = { nombre: "Representante de ejemplo", doc: "CC 1.000.000.108" };

export const PROVIDERS: Provider[] = [
  valid("900.000.101-1", "Distribuidora Río Sipí S.A.S.", "Agua potable y kits de agua", ["agua"], "2011-03-02", "2026-08-14", "agua potable"),
  valid("900.000.102-2", "Suministros La Ensenada S.A.S.", "Kits de aseo e higiene", ["aseo"], "2015-06-19", "2026-08-20", "kits de aseo"),
  valid("900.000.103-3", "Droguería Andágueda S.A.S.", "Medicamentos y botiquines", ["salud"], "2009-01-12", "2026-08-12", "medicamentos"),
  valid("900.000.104-4", "Víveres del San Juan S.A.S.", "Mercados familiares", ["alimentacion"], "2013-10-05", "2026-09-02", "alimentos"),
  valid("900.000.107-7", "Agua Clara del Chocó S.A.S.", "Agua potable y bidones", ["agua"], "2016-02-11", "2025-05-10", "agua potable"),
  // Su representante legal es el mismo de la empresa "creada la semana pasada" de la inscripción de ejemplo.
  { ...valid("900.000.108-8", "Toldos y Lonas de Occidente S.A.S.", "Carpas familiares y lonas", ["albergue"], "2012-07-30", "2025-05-15", "carpas"), rep: REP_DE_EJEMPLO },
  // El contratista de la obra de ejemplo (src/lib/obras/datos.ts).
  valid("900.000.120-9", "Constructora del San Juan S.A.S.", "Obras civiles y reconstrucción", ["salud"], "2007-06-11", "2026-09-28", "obras civiles"),
  valid("900.000.109-9", "Farmacéutica del Litoral S.A.S.", "Botiquines y medicamentos", ["salud"], "2010-05-04", "2026-08-18", "medicamentos"),
  valid("900.000.110-1", "Comercializadora Baudó S.A.S.", "Mercados familiares", ["alimentacion"], "2014-09-22", "2025-05-08", "alimentos"),
  valid("900.000.111-2", "Higiene Total Pacífico S.A.S.", "Kits de aseo e higiene", ["aseo"], "2017-03-15", "2026-08-16", "kits de aseo"),
  valid("900.000.112-3", "Alimentos El Tambo S.A.S.", "Mercados y víveres", ["alimentacion"], "2019-08-01", "2026-11-18", "alimentos"),
  valid("900.000.113-4", "Abastos La Mojana S.A.S.", "Mercados familiares", ["alimentacion"], "2008-04-17", "2026-11-06", "alimentos"),
  valid("900.000.115-6", "Lonas de Urabá S.A.S.", "Carpas familiares y toldos", ["albergue"], "2014-02-03", "2026-08-19", "carpas"),
  valid("900.000.114-5", "Aguas del San Jorge S.A.S.", "Agua potable y bidones", ["agua"], "2013-11-29", "2026-11-07", "agua potable"),
  {
    nit: "901.000.105-5",
    name: "Carpas y Toldos del Pacífico S.A.S.",
    sells: "Carpas familiares",
    rubros: ["albergue"],
    founded: "2026-09-03",
    registered: "2026-09-21",
    status: "revision",
    checks: [
      { text: "Se matriculó el 3 de septiembre de 2026, 24 días después del terremoto", source: "RUES (simulado)", state: "frenada" },
      { text: "Su actividad registrada es venta de motocicletas", source: "DIAN (simulado)", state: "frenada" },
      { text: "Beneficiarios finales declarados", source: "Formulario de inscripción", state: "girada" },
      { text: "Ningún contrato previo con el Estado", source: "SECOP", state: "frenada" },
      { text: "Sin multas, sanciones ni fallos fiscales", source: "Contraloría y Procuraduría", state: "girada" },
      { text: "¿Lo que vende tiene relación con su actividad? 4 % sí", source: "Jev", state: "frenada" },
    ],
  },
  {
    nit: "900.000.106-6",
    name: "Obras y Suministros Atrato S.A.S.",
    sells: "Materiales de construcción",
    rubros: [],
    founded: "2018-04-22",
    registered: "2026-10-30",
    status: "rechazado",
    checks: [
      { text: "Matrícula activa desde 2018", source: "RUES (simulado)", state: "girada" },
      { text: "RUT activo", source: "DIAN (simulado)", state: "girada" },
      { text: "Beneficiarios finales declarados", source: "Formulario de inscripción", state: "girada" },
      { text: "Tiene 3 contratos previos con el Estado", source: "SECOP", state: "girada" },
      { text: "Tiene un fallo de responsabilidad fiscal vigente", source: "Contraloría", state: "frenada" },
    ],
  },
];

/* ---------- Ayudas para armar entregas ---------- */

const ok = (text: string, source?: string): Check => ({ text, source, state: "girada" });

export const cupoOk = (rubro: RubroId, date: string): KeyStatus => ({
  state: "girada",
  checks: [
    ok(`Había cupo en ${rubroName(rubro).toLowerCase()}`, "Cupo dinámico"),
    ok(`Quien compra aprobó la asignación el ${dateShort(date)}`, "Firma del ordenador del gasto"),
  ],
});

export const datosOk = (invoice: Invoice): KeyStatus => ({
  state: "girada",
  checks: [
    ok("Proveedor validado", "RUES, DIAN y SECOP"),
    ok(`Factura ${invoice.number} única: su CUFE no se había cobrado`, "DIAN (simulado)"),
    ok(`Cobra ${pesos(invoice.unitPrice)} por unidad, lo pactado`, "Asignación firmada"),
  ],
});

export const recibidoOk = (text: string): KeyStatus => ({ state: "girada", checks: [ok(text, "Código por SMS")] });

export const espera = (text: string, done: Check[] = []): KeyStatus => ({
  state: "espera",
  checks: [...done, { text, state: "espera" }],
});

/** Un CUFE de ejemplo: 96 caracteres hexadecimales que salen de una semilla, siempre los mismos. */
export function cufeOf(seed: string): string {
  let hash = 2166136261;
  let out = "";
  for (let round = 0; out.length < 96; round++) {
    for (const char of `${seed}:${round}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
    out += hash.toString(16).padStart(8, "0");
  }
  return out.slice(0, 96);
}

export interface PaidSpec {
  qty: number;
  /** Días desde la aprobación hasta la factura. */
  after: number;
  invoice: string;
}

/** Lo que una entrega hereda de su asignación. */
export interface EntregaBase {
  id: string;
  folio: string;
  n: number;
  unitPrice: number;
  rubro: RubroId;
  approved: string;
  junta: string;
}

export type EntregaSpec = PaidSpec | ((base: EntregaBase) => Omit<Entrega, "id" | "folio" | "n">);

export interface AsignacionSpec extends Omit<Asignacion, "entregas"> {
  entregas: EntregaSpec[];
}

/** Una entrega que ya pasó por las tres llaves: factura, recibido dos días después y giro al otro día. */
export function paidEntrega(base: EntregaBase, spec: PaidSpec): Entrega {
  const invoiceDate = addDays(base.approved, spec.after);
  const receivedDate = addDays(invoiceDate, 2);
  const amount = (spec.qty * base.unitPrice) / 1e6;
  const invoice: Invoice = { number: spec.invoice, cufe: cufeOf(spec.invoice), date: invoiceDate, total: amount, unitPrice: base.unitPrice };
  return {
    id: base.id,
    folio: base.folio,
    n: base.n,
    qty: spec.qty,
    amount,
    invoice,
    received: { date: receivedDate, qty: spec.qty, by: base.junta },
    paid: addDays(receivedDate, 1),
    keys: {
      cupo: cupoOk(base.rubro, base.approved),
      datos: datosOk(invoice),
      recibido: recibidoOk(`${base.junta} confirmó ${spec.qty.toLocaleString("es-CO")} unidades`),
    },
  };
}

/** Arma las asignaciones de una emergencia y numera sus pagos con un folio común: TL-TER-0101. */
export function buildAsignaciones(code: string, specs: AsignacionSpec[], juntaOf: (municipio: string) => string): Asignacion[] {
  let seq = 100;
  return specs.map((spec) => ({
    ...spec,
    entregas: spec.entregas.map((entrega, index) => {
      seq += 1;
      const base: EntregaBase = {
        id: `${spec.id}-${index + 1}`,
        folio: `TL-${code}-${String(seq).padStart(4, "0")}`,
        n: index + 1,
        unitPrice: spec.unitPrice,
        rubro: spec.rubro,
        approved: spec.date,
        junta: juntaOf(spec.municipio),
      };
      return typeof entrega === "function" ? { id: base.id, folio: base.folio, n: base.n, ...entrega(base) } : paidEntrega(base, entrega);
    }),
  }));
}
