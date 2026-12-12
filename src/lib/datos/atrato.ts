// Inundaciones del Atrato, mayo a noviembre de 2025. Emergencia cerrada de ejemplo: actores, cifras y pagos
// son inventados. Su calificación y sus porcentajes finales alimentan el arranque de la siguiente inundación.

import type { Check } from "@/lib/llaves";

import { buildAsignaciones, cufeOf, cupoOk, type EntregaBase } from "./comun";
import type { Emergencia, Invoice } from "./tipos";

const MUNICIPIOS = [
  { id: "quibdo", name: "Quibdó", department: "Chocó", families: 3400 },
  { id: "bojaya", name: "Bojayá", department: "Chocó", families: 2100 },
  { id: "medio-atrato", name: "Medio Atrato", department: "Chocó", families: 1500 },
];

const nameOf = (id: string) => MUNICIPIOS.find((municipio) => municipio.id === id)?.name ?? id;
const junta = (id: string) => `La junta de acción comunal de ${nameOf(id)}`;
const edan = (id: string) => `Evaluación de daños de la alcaldía de ${nameOf(id)}`;

const stop = (text: string, source?: string): Check => ({ text, source, state: "frenada" });
const ok = (text: string, source?: string): Check => ({ text, source, state: "girada" });

/** Quibdó, botiquines entrega 2: cobró de más, se frenó y la coordinación la rechazó. */
const botiquinesQuibdo2 = (base: EntregaBase) => {
  const inv: Invoice = { number: "DA-1544", cufe: cufeOf("DA-1544"), date: "2025-08-02", total: (1000 * 412000) / 1e6, unitPrice: 412000 };
  return {
    qty: 1000,
    amount: (1000 * base.unitPrice) / 1e6,
    invoice: inv,
    decision: {
      outcome: "rechazado" as const,
      by: "Coordinación de la emergencia",
      date: "2025-08-05",
      note: "Se pidió una factura nueva al precio pactado. El proveedor no la envió y la entrega se compró a otro.",
    },
    keys: {
      cupo: cupoOk(base.rubro, base.approved),
      datos: {
        state: "frenada" as const,
        checks: [ok("Proveedor validado", "RUES, DIAN y SECOP"), stop("Cobra $412.000 por botiquín y lo pactado fue $298.000: 38 % más", "Asignación firmada")],
      },
      recibido: { state: "espera" as const, checks: [{ text: "La entrega no se hizo", state: "espera" as const }] },
    },
  };
};

const asignaciones = buildAsignaciones(
  "ATR",
  [
    {
      id: "mercados-bojaya",
      title: "Mercados para Bojayá",
      buyer: "fondo",
      municipio: "bojaya",
      rubro: "alimentacion",
      necesidad: "bojaya-alimentacion",
      provider: "900.000.110-1",
      item: "Mercado familiar",
      unit: "mercados familiares",
      unitPrice: 150000,
      date: "2025-05-09",
      entregas: [
        { qty: 2500, after: 4, invoice: "CB-0211" },
        { qty: 2500, after: 11, invoice: "CB-0236" },
        { qty: 2500, after: 19, invoice: "CB-0262" },
        { qty: 2500, after: 27, invoice: "CB-0290" },
      ],
    },
    {
      id: "mercados-quibdo",
      title: "Mercados para Quibdó",
      buyer: "gobernacion-choco",
      municipio: "quibdo",
      rubro: "alimentacion",
      necesidad: "quibdo-alimentacion",
      provider: "900.000.110-1",
      item: "Mercado familiar",
      unit: "mercados familiares",
      unitPrice: 152000,
      date: "2025-05-12",
      entregas: [
        { qty: 2000, after: 5, invoice: "CB-0219" },
        { qty: 2000, after: 13, invoice: "CB-0244" },
      ],
    },
    {
      id: "agua-bojaya",
      title: "Agua potable para Bojayá",
      buyer: "fondo",
      municipio: "bojaya",
      rubro: "agua",
      necesidad: "bojaya-agua",
      provider: "900.000.107-7",
      item: "Kit de agua potable",
      unit: "kits de agua",
      unitPrice: 19500,
      date: "2025-05-08",
      entregas: [
        { qty: 15000, after: 3, invoice: "AC-0402" },
        { qty: 15000, after: 9, invoice: "AC-0431" },
        { qty: 15000, after: 16, invoice: "AC-0466" },
      ],
    },
    {
      id: "agua-medio-atrato",
      title: "Agua potable para Medio Atrato",
      buyer: "cooperacion",
      municipio: "medio-atrato",
      rubro: "agua",
      necesidad: "medio-atrato-agua",
      provider: "900.000.107-7",
      item: "Kit de agua potable",
      unit: "kits de agua",
      unitPrice: 20000,
      date: "2025-05-20",
      entregas: [
        { qty: 10000, after: 5, invoice: "AC-0450" },
        { qty: 10000, after: 14, invoice: "AC-0488" },
      ],
    },
    {
      id: "carpas-bojaya",
      title: "Carpas para Bojayá",
      buyer: "fondo",
      municipio: "bojaya",
      rubro: "albergue",
      necesidad: "bojaya-albergue",
      provider: "900.000.108-8",
      item: "Carpa familiar",
      unit: "carpas familiares",
      unitPrice: 1240000,
      date: "2025-05-10",
      entregas: [
        { qty: 400, after: 6, invoice: "TLO-0402" },
        { qty: 400, after: 18, invoice: "TLO-0437" },
      ],
    },
    {
      id: "botiquines-quibdo",
      title: "Botiquines para Quibdó",
      buyer: "cooperacion",
      municipio: "quibdo",
      rubro: "salud",
      necesidad: "quibdo-salud",
      provider: "900.000.103-3",
      item: "Botiquín de primeros auxilios",
      unit: "botiquines",
      unitPrice: 298000,
      date: "2025-07-15",
      entregas: [{ qty: 1000, after: 6, invoice: "DA-1520" }, botiquinesQuibdo2],
    },
    {
      id: "aseo-medio-atrato",
      title: "Kits de aseo para Medio Atrato",
      buyer: "gobernacion-choco",
      municipio: "medio-atrato",
      rubro: "aseo",
      necesidad: "medio-atrato-aseo",
      provider: "900.000.102-2",
      item: "Kit de aseo",
      unit: "kits de aseo",
      unitPrice: 40000,
      date: "2025-06-02",
      entregas: [
        { qty: 5000, after: 7, invoice: "SLE-0402" },
        { qty: 5000, after: 15, invoice: "SLE-0429" },
      ],
    },
  ],
  junta,
);

const need = (municipio: string, rubro: Emergencia["necesidades"][number]["rubro"], qty: number, unit: string, families: number, date: string) => ({
  id: `${municipio}-${rubro}`,
  municipio,
  rubro,
  qty,
  unit,
  families,
  source: edan(municipio),
  date,
  priority: "alta" as const,
});

export const ATRATO: Emergencia = {
  id: "atrato-2025",
  code: "ATR",
  name: "Inundaciones del Atrato",
  kind: "Inundación",
  status: "cerrada",
  start: "2025-05-02",
  end: "2025-11-28",
  place: "Chocó",
  summary: "El río Atrato se desbordó durante semanas y dejó sin casa a familias de tres municipios. Es una emergencia de ejemplo, ya cerrada.",
  legal: "Decreto departamental de calamidad pública (ejemplo)",
  photo: "lancha",
  pcts: { alimentacion: 31, agua: 23, albergue: 19, salud: 14, aseo: 13 },
  aportes: [
    { id: "atr-fondo", actor: "fondo", amount: 4200, backing: "Resolución de asignación de recursos", date: "2025-05-05" },
    { id: "atr-gob", actor: "gobernacion-choco", amount: 1100, backing: "Decreto de calamidad pública", date: "2025-05-04" },
    { id: "atr-coop", actor: "cooperacion", amount: 800, backing: "Convenio firmado", date: "2025-05-18" },
  ],
  municipios: MUNICIPIOS,
  necesidades: [
    need("bojaya", "alimentacion", 10000, "mercados familiares", 2100, "2025-05-04"),
    need("bojaya", "agua", 45000, "kits de agua", 2100, "2025-05-04"),
    need("bojaya", "albergue", 900, "carpas familiares", 900, "2025-05-04"),
    need("quibdo", "alimentacion", 4500, "mercados familiares", 1500, "2025-05-05"),
    need("quibdo", "salud", 2000, "botiquines", 2000, "2025-05-06"),
    need("medio-atrato", "agua", 20000, "kits de agua", 1000, "2025-05-06"),
    need("medio-atrato", "aseo", 10000, "kits de aseo", 1500, "2025-05-07"),
  ],
  convocatorias: [],
  ofertas: [],
  asignaciones,
  log: [
    { at: "2025-11-28T12:00:00", who: "Coordinación de la emergencia", what: "Cerró la emergencia y publicó su calificación" },
    { at: "2025-08-05T16:00:00", who: "Coordinación de la emergencia", what: "Rechazó el pago TL-ATR-0115 por sobrecosto: la entrega se compró a otro proveedor" },
    { at: "2025-05-18T11:00:00", who: "Cooperación internacional", what: "Comprometió $800 M con convenio firmado" },
    { at: "2025-05-05T08:00:00", who: "Fondo nacional de la emergencia", what: "Comprometió $4.200 M con resolución de asignación de recursos" },
    { at: "2025-05-04T19:00:00", who: "Gobernación del Chocó", what: "Comprometió $1.100 M con decreto de calamidad pública" },
    { at: "2025-05-03T07:00:00", who: "Coordinación de la emergencia", what: "Abrió la emergencia con cinco rubros a partir de las evaluaciones de daños" },
  ],
};
