// Inundaciones en La Mojana desde el 3 de noviembre de 2026. Emergencia de ejemplo: actores, cifras y pagos
// son inventados. Sus porcentajes de arranque se sugirieron a partir de las inundaciones del Atrato de 2025.

import type { Check } from "@/lib/llaves";

import { buildAsignaciones, cufeOf, cupoOk, datosOk, espera, type EntregaBase } from "./comun";
import type { Emergencia, Invoice } from "./tipos";

const MUNICIPIOS = [
  { id: "majagual", name: "Majagual", department: "Sucre", families: 2600 },
  { id: "guaranda", name: "Guaranda", department: "Sucre", families: 1400 },
  { id: "san-marcos", name: "San Marcos", department: "Sucre", families: 1100 },
];

const nameOf = (id: string) => MUNICIPIOS.find((municipio) => municipio.id === id)?.name ?? id;
const junta = (id: string) => `La junta de acción comunal de ${nameOf(id)}`;

const invoice = (number: string, date: string, qty: number, unitPrice: number): Invoice => ({
  number,
  cufe: cufeOf(number),
  date,
  total: (qty * unitPrice) / 1e6,
  unitPrice,
});

const ok = (text: string, source?: string): Check => ({ text, source, state: "girada" });

const waitingReceipt = (number: string, date: string, qty: number, code: string, municipio: string) => (base: EntregaBase) => {
  const inv = invoice(number, date, qty, base.unitPrice);
  return {
    qty,
    amount: inv.total,
    code,
    invoice: inv,
    keys: {
      cupo: cupoOk(base.rubro, base.approved),
      datos: datosOk(inv),
      recibido: espera("Nadie ha confirmado todavía", [ok(`Se envió el código a la junta de acción comunal de ${nameOf(municipio)}`, "SMS y WhatsApp")]),
    },
  };
};

const waitingInvoice = (qty: number) => (base: EntregaBase) => ({
  qty,
  amount: (qty * base.unitPrice) / 1e6,
  keys: {
    cupo: cupoOk(base.rubro, base.approved),
    datos: espera("La factura electrónica no ha llegado", [ok("Proveedor validado", "RUES, DIAN y SECOP")]),
    recibido: espera("La entrega no ha llegado"),
  },
});

const asignaciones = buildAsignaciones(
  "MOJ",
  [
    {
      id: "mercados-majagual",
      title: "Mercados para Majagual",
      buyer: "fondo",
      municipio: "majagual",
      rubro: "alimentacion",
      necesidad: "majagual-alimentacion",
      provider: "900.000.113-4",
      item: "Mercado familiar",
      unit: "mercados familiares",
      unitPrice: 154000,
      date: "2026-11-09",
      entregas: [{ qty: 2000, after: 6, invoice: "AM-0091" }, waitingReceipt("AM-0104", "2026-12-08", 2000, "7713", "majagual"), waitingInvoice(2000)],
    },
    {
      id: "agua-majagual",
      title: "Agua potable para Majagual",
      buyer: "fondo",
      municipio: "majagual",
      rubro: "agua",
      necesidad: "majagual-agua",
      provider: "900.000.114-5",
      item: "Kit de agua potable",
      unit: "kits de agua",
      unitPrice: 20000,
      date: "2026-11-10",
      entregas: [{ qty: 10000, after: 5, invoice: "ASJ-0310" }, waitingReceipt("ASJ-0327", "2026-12-09", 10000, "7720", "majagual")],
    },
    {
      id: "carpas-guaranda",
      title: "Carpas para Guaranda",
      buyer: "gobernacion-sucre",
      municipio: "guaranda",
      rubro: "albergue",
      necesidad: "guaranda-albergue",
      provider: "900.000.108-8",
      item: "Carpa familiar",
      unit: "carpas familiares",
      unitPrice: 1250000,
      date: "2026-11-08",
      entregas: [{ qty: 300, after: 4, invoice: "TLO-0952" }],
    },
    {
      id: "aseo-san-marcos",
      title: "Kits de aseo para San Marcos",
      buyer: "fundacion-agua-viva",
      municipio: "san-marcos",
      rubro: "aseo",
      necesidad: "san-marcos-aseo",
      provider: "900.000.111-2",
      item: "Kit de aseo",
      unit: "kits de aseo",
      unitPrice: 40000,
      date: "2026-12-01",
      entregas: [waitingInvoice(3000)],
    },
  ],
  junta,
);

export const MOJANA: Emergencia = {
  id: "mojana-2026",
  code: "MOJ",
  name: "Inundaciones en La Mojana",
  kind: "Inundación",
  status: "activa",
  start: "2026-11-03",
  place: "Sucre",
  summary: "El río Cauca rompió un dique y el agua cubrió veredas de tres municipios de Sucre. Es una emergencia de ejemplo.",
  legal: "Decreto departamental de calamidad pública (ejemplo)",
  photo: "rio",
  pcts: { alimentacion: 37, agua: 25, albergue: 20, salud: 10, aseo: 8 },
  suggestedFrom: "atrato-2025",
  aportes: [
    { id: "moj-fondo", actor: "fondo", amount: 2800, backing: "Resolución de asignación de recursos", date: "2026-11-06" },
    { id: "moj-gob", actor: "gobernacion-sucre", amount: 700, backing: "Decreto de calamidad pública", date: "2026-11-05" },
    { id: "moj-fund", actor: "fundacion-agua-viva", amount: 180, backing: "Carta de compromiso", date: "2026-11-12" },
  ],
  municipios: MUNICIPIOS,
  necesidades: [
    { id: "majagual-alimentacion", municipio: "majagual", rubro: "alimentacion", qty: 9000, unit: "mercados familiares", families: 2600, source: "Evaluación de daños de la alcaldía de Majagual", date: "2026-11-05", priority: "alta" },
    { id: "majagual-agua", municipio: "majagual", rubro: "agua", qty: 40000, unit: "kits de agua", families: 2000, source: "Evaluación de daños de la alcaldía de Majagual", date: "2026-11-05", priority: "alta" },
    { id: "guaranda-alimentacion", municipio: "guaranda", rubro: "alimentacion", qty: 4000, unit: "mercados familiares", families: 1400, source: "Evaluación de daños de la alcaldía de Guaranda", date: "2026-11-06", priority: "alta" },
    { id: "guaranda-albergue", municipio: "guaranda", rubro: "albergue", qty: 500, unit: "carpas familiares", families: 500, source: "Evaluación de daños de la alcaldía de Guaranda", date: "2026-11-06", priority: "alta" },
    { id: "san-marcos-aseo", municipio: "san-marcos", rubro: "aseo", qty: 6000, unit: "kits de aseo", families: 1100, source: "Evaluación de daños de la alcaldía de San Marcos", date: "2026-11-07", priority: "media" },
  ],
  convocatorias: [
    {
      id: "conv-mercados-guaranda",
      necesidad: "guaranda-alimentacion",
      buyer: "gobernacion-sucre",
      item: "Mercado familiar",
      unit: "mercados familiares",
      qty: 2500,
      refPrice: 155000,
      opened: "2026-12-07",
      closes: "2026-12-16",
      status: "abierta",
    },
  ],
  ofertas: [
    { id: "of-m1", convocatoria: "conv-mercados-guaranda", provider: "900.000.113-4", unitPrice: 153000, qty: 2500, days: 4, date: "2026-12-08" },
    { id: "of-m2", convocatoria: "conv-mercados-guaranda", provider: "900.000.110-1", unitPrice: 155000, qty: 2500, days: 6, date: "2026-12-09" },
  ],
  asignaciones,
  log: [
    { at: "2026-12-07T10:00:00", who: "Gobernación de Sucre", what: "Publicó la convocatoria de 2.500 mercados para Guaranda" },
    { at: "2026-11-12T09:30:00", who: "Fundación Agua Viva", what: "Comprometió $180 M con carta de compromiso" },
    { at: "2026-11-06T08:00:00", who: "Fondo nacional de la emergencia", what: "Comprometió $2.800 M con resolución de asignación de recursos" },
    {
      at: "2026-11-08T16:00:00",
      who: "Coordinación de la emergencia",
      what: "Ajustó el reparto sugerido: salud sube de 6 % a 10 % y alimentación baja de 41 % a 37 %, por el riesgo de enfermedades con el agua estancada",
    },
    { at: "2026-11-05T18:10:00", who: "Gobernación de Sucre", what: "Comprometió $700 M con decreto de calamidad pública" },
    {
      at: "2026-11-04T07:30:00",
      who: "Coordinación de la emergencia",
      what: "Abrió la emergencia con el reparto que dejaron las inundaciones del Atrato de 2025",
    },
  ],
};
