// El terremoto del 10 de agosto de 2026 (magnitud 7,4, epicentro en San José del Palmar, Chocó).
// El contexto es real; actores, cifras, proveedores y pagos son de ejemplo.

import type { Check } from "@/lib/llaves";

import { buildAsignaciones, cufeOf, cupoOk, datosOk, espera, type EntregaBase } from "./comun";
import type { Emergencia, Invoice, Municipio } from "./tipos";

const START = "2026-08-10";

// Las coordenadas son el centro de cada municipio en el censo del DANE (2018)
const MUNICIPIOS: Municipio[] = [
  { id: "tado", name: "Tadó", department: "Chocó", families: 3000, coords: [-76.3311, 5.2661] },
  { id: "istmina", name: "Istmina", department: "Chocó", families: 2200, coords: [-76.8692, 4.7398] },
  { id: "palmar", name: "San José del Palmar", department: "Chocó", families: 4100, coords: [-76.28, 4.9587] },
  { id: "novita", name: "Nóvita", department: "Chocó", families: 1300, coords: [-76.6182, 4.8534] },
  { id: "condoto", name: "Condoto", department: "Chocó", families: 1250, coords: [-76.5275, 5.0737] },
];

const nameOf = (id: string) => MUNICIPIOS.find((municipio) => municipio.id === id)?.name ?? id;
const junta = (id: string) => `La junta de acción comunal de ${nameOf(id)}`;
const edan = (id: string) => `Evaluación de daños de la alcaldía de ${nameOf(id)}`;

const invoice = (number: string, date: string, qty: number, unitPrice: number): Invoice => ({
  number,
  cufe: cufeOf(number),
  date,
  total: (qty * unitPrice) / 1e6,
  unitPrice,
});

const frenada = (checks: Check[]) => ({ state: "frenada" as const, checks });
const ok = (text: string, source?: string): Check => ({ text, source, state: "girada" });
const stop = (text: string, source?: string): Check => ({ text, source, state: "frenada" });

/* ---------- Pagos con una historia ---------- */

/** Tadó, entrega 3: todo en regla, falta que la junta confirme. */
const aguaTado3 = (base: EntregaBase) => {
  const inv = invoice("FE-2245", "2026-12-04", 10000, base.unitPrice);
  return {
    qty: 10000,
    amount: inv.total,
    code: "4821",
    invoice: inv,
    keys: {
      cupo: cupoOk(base.rubro, base.approved),
      datos: datosOk(inv),
      recibido: espera("Nadie ha confirmado todavía", [ok("Se envió el código a la junta de acción comunal de Tadó", "SMS y WhatsApp")]),
    },
  };
};

/** Tadó, entrega 4: la factura cobra 38 % más de lo pactado en la asignación. */
const aguaTado4 = (base: EntregaBase) => {
  const inv = invoice("FE-2291", "2026-12-09", 10000, 27600);
  return {
    qty: 10000,
    amount: (10000 * base.unitPrice) / 1e6,
    invoice: inv,
    keys: {
      cupo: cupoOk(base.rubro, base.approved),
      datos: frenada([
        ok("Proveedor validado", "RUES, DIAN y SECOP"),
        ok("Factura FE-2291 única", "DIAN (simulado)"),
        stop("Cobra $27.600 por kit y lo pactado fue $20.000: 38 % más", "Asignación firmada"),
      ]),
      recibido: espera("La entrega no ha llegado"),
    },
  };
};

/** San José del Palmar, entrega 3: llegó una factura que ya se había cobrado en Tadó. */
const aguaPalmar3 = (base: EntregaBase) => {
  const inv: Invoice = { ...invoice("FE-2207", "2026-12-07", 10000, 20000), cufe: cufeOf("FE-2207") };
  return {
    qty: 15000,
    amount: (15000 * base.unitPrice) / 1e6,
    invoice: inv,
    keys: {
      cupo: cupoOk(base.rubro, base.approved),
      datos: frenada([
        ok("Proveedor validado", "RUES, DIAN y SECOP"),
        stop("La factura FE-2207 ya se cobró el 26 de noviembre en el pago TL-TER-0102 de Tadó", "Facturas de la plataforma"),
      ]),
      recibido: espera("La entrega no ha llegado"),
    },
  };
};

/** San José del Palmar, carpas entrega 3: falta que la junta confirme. */
const carpasPalmar3 = (base: EntregaBase) => {
  const inv = invoice("TLO-0931", "2026-12-08", 600, base.unitPrice);
  return {
    qty: 600,
    amount: inv.total,
    code: "5307",
    invoice: inv,
    keys: {
      cupo: cupoOk(base.rubro, base.approved),
      datos: datosOk(inv),
      recibido: espera("Nadie ha confirmado todavía", [ok("Se envió el código a la junta de acción comunal de San José del Palmar", "SMS y WhatsApp")]),
    },
  };
};

/** Nóvita, botiquines entrega 2: el proveedor no ha cargado la factura. */
const botiquinesNovita2 = (base: EntregaBase) => ({
  qty: 1500,
  amount: (1500 * base.unitPrice) / 1e6,
  code: "3916",
  keys: {
    cupo: cupoOk(base.rubro, base.approved),
    datos: espera("La factura electrónica no ha llegado", [ok("Proveedor validado", "RUES, DIAN y SECOP")]),
    recibido: espera("La entrega no ha llegado"),
  },
});

/** Istmina, mercados entrega 3: llegó y la factura está bien, pero falta la firma de quien compra. */
const mercadosIstmina3 = (base: EntregaBase) => {
  const inv = invoice("VS-0489", "2026-12-02", 2000, base.unitPrice);
  return {
    qty: 2000,
    amount: inv.total,
    invoice: inv,
    received: { date: "2026-12-04", qty: 2000, by: junta("istmina") },
    keys: {
      cupo: espera("Falta la firma del ordenador del gasto", [ok("Hay cupo en alimentación", "Cupo dinámico")]),
      datos: datosOk(inv),
      recibido: { state: "girada" as const, checks: [ok("La junta de acción comunal de Istmina confirmó 2.000 mercados", "Código por SMS")] },
    },
  };
};

/** Condoto, mercados entrega 2: falta que la junta confirme. */
const mercadosCondoto2 = (base: EntregaBase) => {
  const inv = invoice("VS-0502", "2026-12-06", 1900, base.unitPrice);
  return {
    qty: 1900,
    amount: inv.total,
    code: "6142",
    invoice: inv,
    keys: {
      cupo: cupoOk(base.rubro, base.approved),
      datos: datosOk(inv),
      recibido: espera("Nadie ha confirmado todavía", [ok("Se envió el código a la junta de acción comunal de Condoto", "SMS y WhatsApp")]),
    },
  };
};

/** Istmina, aseo entrega 2: la junta dice que llegaron 1.800 de 3.000 kits. */
const aseoIstmina2 = (base: EntregaBase) => {
  const inv = invoice("SLE-1180", "2026-12-01", 3000, base.unitPrice);
  return {
    qty: 3000,
    amount: inv.total,
    invoice: inv,
    received: { date: "2026-12-03", qty: 1800, by: junta("istmina") },
    keys: {
      cupo: cupoOk(base.rubro, base.approved),
      datos: datosOk(inv),
      recibido: frenada([
        stop("«Llegaron 1.800 kits, faltan 1.200»", "Mensaje de la junta de acción comunal de Istmina"),
        stop("¿Reporta una entrega incompleta? 96 % sí", "Jev"),
      ]),
    },
  };
};

const asignaciones = buildAsignaciones(
  "TER",
  [
    /* ----- Agua potable ----- */
    {
      id: "agua-tado",
      title: "Agua potable para Tadó",
      buyer: "fondo",
      municipio: "tado",
      rubro: "agua",
      necesidad: "tado-agua",
      provider: "900.000.101-1",
      item: "Kit de agua potable",
      unit: "kits de agua",
      unitPrice: 20000,
      date: "2026-11-10",
      entregas: [{ qty: 10000, after: 8, invoice: "FE-2188" }, { qty: 10000, after: 16, invoice: "FE-2207" }, aguaTado3, aguaTado4],
    },
    {
      id: "agua-istmina",
      title: "Agua potable para Istmina",
      buyer: "gobernacion-choco",
      municipio: "istmina",
      rubro: "agua",
      necesidad: "istmina-agua",
      provider: "900.000.107-7",
      item: "Kit de agua potable",
      unit: "kits de agua",
      unitPrice: 20200,
      date: "2026-09-05",
      entregas: [
        { qty: 12000, after: 6, invoice: "AC-1102" },
        { qty: 12000, after: 14, invoice: "AC-1131" },
        { qty: 12000, after: 22, invoice: "AC-1160" },
      ],
    },
    {
      id: "agua-palmar",
      title: "Agua potable para San José del Palmar",
      buyer: "fondo",
      municipio: "palmar",
      rubro: "agua",
      necesidad: "palmar-agua",
      provider: "900.000.101-1",
      item: "Kit de agua potable",
      unit: "kits de agua",
      unitPrice: 19800,
      date: "2026-08-24",
      entregas: [{ qty: 15000, after: 5, invoice: "FE-1904" }, { qty: 15000, after: 12, invoice: "FE-1958" }, aguaPalmar3],
    },
    {
      id: "agua-novita",
      title: "Agua potable para Nóvita",
      buyer: "cooperacion",
      municipio: "novita",
      rubro: "agua",
      necesidad: "novita-agua",
      provider: "900.000.107-7",
      item: "Kit de agua potable",
      unit: "kits de agua",
      unitPrice: 20000,
      date: "2026-09-20",
      entregas: [
        { qty: 10000, after: 7, invoice: "AC-1144" },
        { qty: 10000, after: 15, invoice: "AC-1178" },
      ],
    },
    {
      id: "agua-condoto",
      title: "Agua potable para Condoto",
      buyer: "fundacion-pacifico",
      municipio: "condoto",
      rubro: "agua",
      necesidad: "condoto-agua",
      provider: "900.000.101-1",
      item: "Kit de agua potable",
      unit: "kits de agua",
      unitPrice: 20500,
      date: "2026-10-02",
      entregas: [{ qty: 4000, after: 6, invoice: "FE-2061" }],
    },

    /* ----- Albergue ----- */
    {
      id: "carpas-palmar",
      title: "Carpas para San José del Palmar",
      buyer: "fondo",
      municipio: "palmar",
      rubro: "albergue",
      necesidad: "palmar-albergue",
      provider: "900.000.108-8",
      item: "Carpa familiar",
      unit: "carpas familiares",
      unitPrice: 1250000,
      date: "2026-08-20",
      entregas: [{ qty: 600, after: 9, invoice: "TLO-0812" }, { qty: 600, after: 30, invoice: "TLO-0866" }, carpasPalmar3],
    },
    {
      id: "carpas-tado",
      title: "Carpas para Tadó",
      buyer: "fondo",
      municipio: "tado",
      rubro: "albergue",
      necesidad: "tado-albergue",
      provider: "900.000.115-6",
      item: "Carpa familiar",
      unit: "carpas familiares",
      unitPrice: 1240000,
      date: "2026-09-01",
      entregas: [
        { qty: 400, after: 8, invoice: "LU-0215" },
        { qty: 400, after: 20, invoice: "LU-0236" },
      ],
    },
    {
      id: "carpas-istmina",
      title: "Carpas para Istmina",
      buyer: "fundacion-pacifico",
      municipio: "istmina",
      rubro: "albergue",
      necesidad: "istmina-albergue",
      provider: "900.000.108-8",
      item: "Carpa familiar",
      unit: "carpas familiares",
      unitPrice: 1280000,
      date: "2026-09-12",
      entregas: [{ qty: 155, after: 7, invoice: "TLO-0851" }],
    },

    /* ----- Salud ----- */
    {
      id: "botiquines-novita",
      title: "Botiquines para Nóvita",
      buyer: "cooperacion",
      municipio: "novita",
      rubro: "salud",
      necesidad: "novita-salud",
      provider: "900.000.103-3",
      item: "Botiquín de primeros auxilios",
      unit: "botiquines",
      unitPrice: 300000,
      date: "2026-11-02",
      entregas: [{ qty: 1500, after: 9, invoice: "DA-2987" }, botiquinesNovita2],
    },
    {
      id: "botiquines-palmar",
      title: "Botiquines para San José del Palmar",
      buyer: "fondo",
      municipio: "palmar",
      rubro: "salud",
      necesidad: "palmar-salud",
      provider: "900.000.109-9",
      item: "Botiquín de primeros auxilios",
      unit: "botiquines",
      unitPrice: 296000,
      date: "2026-08-22",
      entregas: [
        { qty: 1200, after: 6, invoice: "FL-0410" },
        { qty: 1200, after: 18, invoice: "FL-0433" },
      ],
    },
    {
      id: "botiquines-tado",
      title: "Botiquines para Tadó",
      buyer: "gobernacion-choco",
      municipio: "tado",
      rubro: "salud",
      necesidad: "tado-salud",
      provider: "900.000.103-3",
      item: "Botiquín de primeros auxilios",
      unit: "botiquines",
      unitPrice: 304000,
      date: "2026-09-10",
      entregas: [{ qty: 1600, after: 8, invoice: "DA-2811" }],
    },

    /* ----- Alimentación ----- */
    {
      id: "mercados-istmina",
      title: "Mercados para Istmina",
      buyer: "fondo",
      municipio: "istmina",
      rubro: "alimentacion",
      necesidad: "istmina-alimentacion",
      provider: "900.000.104-4",
      item: "Mercado familiar",
      unit: "mercados familiares",
      unitPrice: 155000,
      date: "2026-10-01",
      entregas: [{ qty: 2000, after: 40, invoice: "VS-0412" }, { qty: 2000, after: 51, invoice: "VS-0447" }, mercadosIstmina3],
    },
    {
      id: "mercados-tado",
      title: "Mercados para Tadó",
      buyer: "fondo",
      municipio: "tado",
      rubro: "alimentacion",
      necesidad: "tado-alimentacion",
      provider: "900.000.110-1",
      item: "Mercado familiar",
      unit: "mercados familiares",
      unitPrice: 153000,
      date: "2026-09-03",
      entregas: [
        { qty: 2000, after: 5, invoice: "CB-0577" },
        { qty: 2000, after: 13, invoice: "CB-0601" },
        { qty: 2000, after: 21, invoice: "CB-0629" },
      ],
    },
    {
      id: "mercados-condoto",
      title: "Mercados para Condoto",
      buyer: "gobernacion-choco",
      municipio: "condoto",
      rubro: "alimentacion",
      necesidad: "condoto-alimentacion",
      provider: "900.000.104-4",
      item: "Mercado familiar",
      unit: "mercados familiares",
      unitPrice: 158000,
      date: "2026-10-15",
      entregas: [{ qty: 1900, after: 12, invoice: "VS-0455" }, mercadosCondoto2],
    },

    /* ----- Aseo ----- */
    {
      id: "aseo-istmina",
      title: "Kits de aseo para Istmina",
      buyer: "fundacion-pacifico",
      municipio: "istmina",
      rubro: "aseo",
      necesidad: "istmina-aseo",
      provider: "900.000.102-2",
      item: "Kit de aseo",
      unit: "kits de aseo",
      unitPrice: 40000,
      date: "2026-10-25",
      entregas: [{ qty: 3000, after: 9, invoice: "SLE-1102" }, aseoIstmina2],
    },
    {
      id: "aseo-tado",
      title: "Kits de aseo para Tadó",
      buyer: "gobernacion-choco",
      municipio: "tado",
      rubro: "aseo",
      necesidad: "tado-aseo",
      provider: "900.000.111-2",
      item: "Kit de aseo",
      unit: "kits de aseo",
      unitPrice: 39000,
      date: "2026-09-08",
      entregas: [
        { qty: 5000, after: 6, invoice: "HT-0218" },
        { qty: 5000, after: 14, invoice: "HT-0240" },
        { qty: 5000, after: 22, invoice: "HT-0263" },
      ],
    },
    {
      id: "aseo-palmar",
      title: "Kits de aseo para San José del Palmar",
      buyer: "empresas",
      municipio: "palmar",
      rubro: "aseo",
      necesidad: "palmar-aseo",
      provider: "900.000.102-2",
      item: "Kit de aseo",
      unit: "kits de aseo",
      unitPrice: 41000,
      date: "2026-09-25",
      entregas: [{ qty: 5500, after: 7, invoice: "SLE-0988" }],
    },
  ],
  junta,
);

const need = (municipio: string, rubro: Emergencia["necesidades"][number]["rubro"], qty: number, unit: string, families: number, date: string, priority: "alta" | "media" = "alta") => ({
  id: `${municipio}-${rubro}`,
  municipio,
  rubro,
  qty,
  unit,
  families,
  source: edan(municipio),
  date,
  priority,
});

export const TERREMOTO: Emergencia = {
  id: "terremoto-2026",
  code: "TER",
  name: "Terremoto del 10 de agosto",
  kind: "Sismo",
  status: "activa",
  start: START,
  place: "Chocó",
  summary: "Sismo de magnitud 7,4 con epicentro en San José del Palmar. El estado de emergencia cubre 16 departamentos; esta demo sigue el gasto en cinco municipios del Chocó.",
  legal: "Decreto 1261 de 2026, que declara el estado de emergencia",
  photo: "agua-2",
  pcts: { agua: 26, albergue: 22, salud: 21, alimentacion: 21, aseo: 10 },
  aportes: [
    { id: "ter-fondo", actor: "fondo", amount: 9000, backing: "Resolución de asignación de recursos", date: "2026-08-14" },
    { id: "ter-gob", actor: "gobernacion-choco", amount: 3000, backing: "Decreto de calamidad pública", date: "2026-08-12" },
    { id: "ter-coop", actor: "cooperacion", amount: 2000, backing: "Convenio firmado", date: "2026-09-15" },
    { id: "ter-fund", actor: "fundacion-pacifico", amount: 600, backing: "Carta de compromiso", date: "2026-08-25" },
    { id: "ter-emp", actor: "empresas", amount: 450, backing: "Certificados de donación", date: "2026-09-01" },
    {
      id: "ter-pers",
      actor: "personas",
      amount: 72,
      backing: "Recaudo en línea",
      date: "2026-08-11",
      via: "fundacion-pacifico",
      note: "1.840 personas. Lo ejecuta la Fundación Manos del Pacífico.",
    },
  ],
  municipios: MUNICIPIOS,
  necesidades: [
    need("tado", "agua", 60000, "kits de agua", 3000, "2026-08-13"),
    need("tado", "albergue", 1000, "carpas familiares", 1000, "2026-08-13"),
    need("tado", "salud", 2000, "botiquines", 2000, "2026-08-14", "media"),
    need("tado", "alimentacion", 8000, "mercados familiares", 2000, "2026-08-13"),
    need("tado", "aseo", 15000, "kits de aseo", 3000, "2026-08-15", "media"),
    need("istmina", "agua", 36000, "kits de agua", 1800, "2026-08-14"),
    need("istmina", "albergue", 400, "carpas familiares", 400, "2026-08-14"),
    need("istmina", "alimentacion", 6000, "mercados familiares", 1500, "2026-08-14"),
    need("istmina", "aseo", 9000, "kits de aseo", 1800, "2026-08-16", "media"),
    need("palmar", "agua", 60000, "kits de agua", 3000, "2026-08-12"),
    need("palmar", "albergue", 2400, "carpas familiares", 2400, "2026-08-12"),
    need("palmar", "salud", 2400, "botiquines", 2400, "2026-08-12"),
    need("palmar", "aseo", 8000, "kits de aseo", 1600, "2026-08-15", "media"),
    need("novita", "agua", 20000, "kits de agua", 1000, "2026-08-15"),
    need("novita", "salud", 3000, "botiquines", 1300, "2026-08-15"),
    need("novita", "alimentacion", 4000, "mercados familiares", 1000, "2026-08-16"),
    need("condoto", "agua", 6000, "kits de agua", 300, "2026-08-16", "media"),
    need("condoto", "alimentacion", 5000, "mercados familiares", 1250, "2026-08-16"),
  ],
  convocatorias: [
    {
      id: "conv-carpas-palmar",
      necesidad: "palmar-albergue",
      buyer: "fondo",
      item: "Carpa familiar",
      unit: "carpas familiares",
      qty: 600,
      refPrice: 1250000,
      opened: "2026-12-03",
      closes: "2026-12-15",
      status: "abierta",
    },
    {
      id: "conv-mercados-novita",
      necesidad: "novita-alimentacion",
      buyer: "cooperacion",
      item: "Mercado familiar",
      unit: "mercados familiares",
      qty: 4000,
      refPrice: 155000,
      opened: "2026-12-06",
      closes: "2026-12-14",
      status: "abierta",
    },
    {
      id: "conv-agua-tado",
      necesidad: "tado-agua",
      buyer: "fondo",
      item: "Kit de agua potable",
      unit: "kits de agua",
      qty: 20000,
      refPrice: 20000,
      opened: "2026-12-08",
      closes: "2026-12-18",
      status: "abierta",
    },
    {
      id: "conv-aseo-istmina",
      necesidad: "istmina-aseo",
      buyer: "fundacion-pacifico",
      item: "Kit de aseo",
      unit: "kits de aseo",
      qty: 3000,
      refPrice: 40000,
      opened: "2026-12-10",
      closes: "2026-12-20",
      status: "abierta",
    },
  ],
  ofertas: [
    { id: "of-1", convocatoria: "conv-carpas-palmar", provider: "900.000.108-8", unitPrice: 1250000, qty: 600, days: 10, date: "2026-12-05" },
    { id: "of-2", convocatoria: "conv-carpas-palmar", provider: "901.000.105-5", unitPrice: 1720000, qty: 600, days: 5, date: "2026-12-06" },
    { id: "of-3", convocatoria: "conv-mercados-novita", provider: "900.000.104-4", unitPrice: 156000, qty: 4000, days: 6, date: "2026-12-08" },
    { id: "of-4", convocatoria: "conv-mercados-novita", provider: "900.000.112-3", unitPrice: 214000, qty: 4000, days: 3, date: "2026-12-09" },
    { id: "of-5", convocatoria: "conv-mercados-novita", provider: "900.000.110-1", unitPrice: 154000, qty: 4000, days: 8, date: "2026-12-10" },
    { id: "of-6", convocatoria: "conv-agua-tado", provider: "900.000.107-7", unitPrice: 19600, qty: 20000, days: 7, date: "2026-12-10" },
  ],
  asignaciones,
  log: [
    { at: "2026-12-09T15:20:00", who: "La junta de acción comunal de Istmina", what: "Reportó que llegaron 1.800 de 3.000 kits de aseo: el pago TL-TER-0134 quedó frenado" },
    { at: "2026-12-09T10:05:00", who: "La plataforma", what: "Frenó la factura FE-2291 de Distribuidora Río Sipí: cobra $27.600 por kit y lo pactado fue $20.000" },
    { at: "2026-12-07T16:40:00", who: "La plataforma", what: "Frenó la factura FE-2207 en San José del Palmar: ya se había cobrado en Tadó" },
    { at: "2026-12-03T09:00:00", who: "Fondo nacional de la emergencia", what: "Publicó la convocatoria de 600 carpas para San José del Palmar; albergue no tiene cupo para asignarla" },
    { at: "2026-11-02T11:30:00", who: "Coordinación de la emergencia", what: "Bajó albergue de 25 % a 22 % y subió agua potable de 23 % a 26 %: albergue quedó en su tope" },
    { at: "2026-09-15T15:30:00", who: "Cooperación internacional", what: "Comprometió $2.000 M con convenio firmado" },
    { at: "2026-09-01T10:15:00", who: "Aportes de empresas", what: "Comprometieron $450 M con certificados de donación" },
    { at: "2026-08-25T14:00:00", who: "Fundación Manos del Pacífico", what: "Comprometió $600 M con carta de compromiso" },
    { at: "2026-08-14T08:30:00", who: "Fondo nacional de la emergencia", what: "Comprometió $9.000 M con resolución de asignación de recursos" },
    { at: "2026-08-12T17:45:00", who: "Gobernación del Chocó", what: "Comprometió $3.000 M con decreto de calamidad pública" },
    { at: "2026-08-11T07:00:00", who: "Coordinación de la emergencia", what: "Abrió la emergencia con cinco rubros a partir de las evaluaciones de daños" },
  ],
};
