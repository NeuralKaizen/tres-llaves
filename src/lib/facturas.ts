// Facturas: lectura de la factura electrónica, las revisiones antes de girar la llave de Datos
// y los datos de ejemplo de la página. Proveedores, CUFE y precios son de ejemplo.

import { findProvider, findRow, money, type Check, type KeyState, type Row } from "./llaves";
import type { Invoice } from "./store";

/* ---------- Formatos ---------- */

const wholePesos = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const longDate = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "UTC" });

/** Precio en pesos, sin abreviar: $27.600. */
export const pesos = (value: number) => `$${wholePesos.format(value)}`;

const asDate = (day: string) => new Date(`${day.slice(0, 10)}T12:00:00Z`);
export const dateLong = (day: string) => longDate.format(asDate(day));
export const dateShort = (day: string) => shortDate.format(asDate(day));

/** El CUFE completo tiene 96 caracteres; en pantalla basta con el principio y el final. */
export const shortCufe = (cufe: string) => (cufe.length > 16 ? `${cufe.slice(0, 8)}…${cufe.slice(-6)}` : cufe);

/** Solo los dígitos del NIT, sin el dígito de verificación, para comparar. */
export const nitBase = (nit: string) => nit.split("-")[0].replace(/\D/g, "");

export const deliveryLabel = (row: Row) => `${row.assignment.title}, entrega ${row.delivery.n}`;

/** Lo que se le asignó a la entrega: cantidad por el precio pactado, en millones. */
export const assignedOf = (row: Row) => (row.delivery.qty * row.assignment.unitPrice) / 1e6;

/* ---------- La factura ---------- */

export interface InvoiceLine {
  description: string;
  qty: number;
  unitPrice: number;
}

export interface InvoiceDoc {
  number: string;
  cufe: string;
  issuer: string;
  nit: string;
  date: string;
  lines: InvoiceLine[];
  /** Total en pesos. */
  total: number;
}

/* ---------- Precios de referencia ---------- */

export interface PriceRef {
  id: string;
  name: string;
  per: string;
  /** Lo que cobra cada proveedor de referencia, por unidad. */
  points: number[];
  median: number;
  suppliers: number;
  invoices: number;
  contracts: number;
  match: RegExp;
}

/** Una factura salta cuando cobra más de 15 % sobre la mediana. */
export const PRICE_TOLERANCE = 0.15;

export const PRICE_REFS: PriceRef[] = [
  {
    id: "agua",
    name: "Kit de agua",
    per: "kit",
    points: [18400, 19300, 19800, 20200, 21000, 22100],
    median: 20000,
    suppliers: 6,
    invoices: 14,
    contracts: 9,
    match: /agua/i,
  },
  {
    id: "botiquin",
    name: "Botiquín",
    per: "botiquín",
    points: [282000, 296000, 304000, 318000],
    median: 300000,
    suppliers: 4,
    invoices: 6,
    contracts: 5,
    match: /botiqu/i,
  },
  {
    id: "aseo",
    name: "Kit de aseo",
    per: "kit",
    points: [37500, 38900, 40000, 41800, 43200],
    median: 40000,
    suppliers: 5,
    invoices: 9,
    contracts: 7,
    match: /aseo|higiene/i,
  },
  {
    id: "mercado",
    name: "Mercado familiar",
    per: "mercado",
    points: [146000, 150500, 153000, 155000, 158000, 161500, 166000],
    median: 155000,
    suppliers: 7,
    invoices: 17,
    contracts: 12,
    match: /mercado|v[ií]veres/i,
  },
  {
    id: "carpa",
    name: "Carpa familiar",
    per: "carpa",
    points: [1180000, 1250000, 1310000],
    median: 1250000,
    suppliers: 3,
    invoices: 4,
    contracts: 3,
    match: /carpa|toldo/i,
  },
];

export const priceRefFor = (description: string) => PRICE_REFS.find((ref) => ref.match.test(description));

/* ---------- Facturas que ya se cobraron en la plataforma ---------- */

export interface Charged {
  cufe: string;
  number: string;
  delivery: string;
  date: string;
  /** En millones. */
  total: number;
}

const CUFE = {
  aguaTado1: "3a1b6bb22cb2d2fd933d22c695b08048893ff7bb704a2f8013909b81c9ea09e8fb94ecb5a5df3a8643f10e12fbcd4977",
  aguaTado2: "cc67b55b241a554cc6c907be2e3bed3712985b807abf701eba538da3ed53cd8b86d405bcf42c6ebdb9485146b311c8d1",
  aguaTado3: "d805ca4db155e696272cb65837a10b45a058eb0e48eec40f78bad018594544e717e9fd5340bcf0bcbf772d1a5288a645",
  aseoIstmina1: "6e00e537dd62c58d7c35066fbdfba00d94834a452cba651583abe919e63a161e461bd633418279e5f467b65197099b7b",
  mercados1: "1f11b4935c37247985a886467afc90ac39e61ae7bcb13a9ee066bc8385ee05ad5c3bcd2be9efee0a362965944d743899",
  mercados2: "d3121effbe92bd5aca0d5296f6417fef4eacb1b84c52271494609bf350c5a248e228ac58ead75792fde7b11526ae5822",
  mercados3: "bf46fd9084c190d691f71ae0a52cd7edbb7dbc81fde27e7361436975ed07fe24eaa0319ef4277e47ba7250ec4ae1bc92",
  novita: "06c72068bb036afedc9868968e76f9b26e51b078c745e41054d119b4726df7cd495a6f559052f679f26f4626dc1a0485",
  sobrecosto: "51b5628d670fddeac6c762ac7d527fe05dcc1d9d124b51630d900c4a0026e5a8270a68ad1e30524e9efb260a3cc78a63",
};

export const CHARGED: Charged[] = [
  { cufe: CUFE.mercados1, number: "VS-0412", delivery: "mercados-istmina-1", date: "2026-11-10", total: 31 },
  { cufe: CUFE.aguaTado1, number: "FE-2188", delivery: "agua-tado-1", date: "2026-11-18", total: 10 },
  { cufe: CUFE.mercados2, number: "VS-0447", delivery: "mercados-istmina-2", date: "2026-11-21", total: 31 },
  { cufe: CUFE.aguaTado2, number: "FE-2207", delivery: "agua-tado-2", date: "2026-11-26", total: 10 },
  { cufe: CUFE.aseoIstmina1, number: "SLE-1180", delivery: "aseo-istmina-1", date: "2026-12-01", total: 12 },
  { cufe: CUFE.mercados3, number: "VS-0489", delivery: "mercados-istmina-3", date: "2026-12-02", total: 31 },
  { cufe: CUFE.aguaTado3, number: "FE-2245", delivery: "agua-tado-3", date: "2026-12-04", total: 10 },
];

/** Lo cobrado de ejemplo más lo que se verificó en esta demo. */
export function chargedWith(stored: Invoice[]): Charged[] {
  const fromDemo = stored.map((invoice) => ({
    cufe: invoice.cufe,
    number: "",
    delivery: invoice.delivery,
    date: invoice.at,
    total: invoice.total,
  }));
  return [...fromDemo, ...CHARGED];
}

/* ---------- Las tres facturas de ejemplo ---------- */

export type ExampleId = "correcta" | "repetida" | "sobrecosto";

export interface ExampleInvoice {
  id: ExampleId;
  label: string;
  hint: string;
  delivery: string;
  doc: InvoiceDoc;
}

const RIO_SIPI = { issuer: "Distribuidora Río Sipí S.A.S.", nit: "900.000.101-1" };

export const EXAMPLES: ExampleInvoice[] = [
  {
    id: "correcta",
    label: "Factura correcta",
    hint: "150 botiquines a $300.000 para Nóvita",
    delivery: "medicamentos-novita-1",
    doc: {
      number: "DA-3051",
      cufe: CUFE.novita,
      issuer: "Droguería Andágueda S.A.S.",
      nit: "900.000.103-3",
      date: "2026-12-11",
      lines: [{ description: "Botiquín de primeros auxilios", qty: 150, unitPrice: 300000 }],
      total: 45_000_000,
    },
  },
  {
    id: "repetida",
    label: "Factura repetida",
    hint: "La misma que ya se cobró en la entrega 2 de Tadó",
    delivery: "agua-tado-4",
    doc: {
      number: "FE-2207",
      cufe: CUFE.aguaTado2,
      ...RIO_SIPI,
      date: "2026-11-26",
      lines: [{ description: "Kit de agua potable", qty: 500, unitPrice: 20000 }],
      total: 10_000_000,
    },
  },
  {
    id: "sobrecosto",
    label: "Factura con sobrecosto",
    hint: "500 kits de agua a $27.600 para Tadó",
    delivery: "agua-tado-4",
    doc: {
      number: "FE-2291",
      cufe: CUFE.sobrecosto,
      ...RIO_SIPI,
      date: "2026-12-09",
      lines: [{ description: "Kit de agua potable", qty: 500, unitPrice: 27600 }],
      total: 13_800_000,
    },
  },
];

export const findExample = (id: ExampleId) => EXAMPLES.find((example) => example.id === id);

/* ---------- Las revisiones ---------- */

export type CheckId = "cufe" | "unico" | "proveedor" | "precio" | "cuadre" | "recibido";

export interface PriceDetail {
  unitPrice: number;
  points: number[];
  median: number;
  suppliers: number;
  diff: number;
  per: string;
}

export interface InvoiceCheck extends Check {
  id: CheckId;
  label: string;
  /** Nombre corto de la alerta cuando la revisión frena. */
  alert: string;
  /** Lo que dice el sello que cae sobre la factura si frena. */
  stamp: string;
  /** Nota al margen de la factura, junto a lo revisado. */
  note?: string;
  source: string;
  price?: PriceDetail;
}

const pct = (value: number) => `${Math.round(Math.abs(value) * 100)} %`;

export function verifyInvoice(doc: InvoiceDoc, row: Row, charged: Charged[], receipt: string | null): InvoiceCheck[] {
  const checks: InvoiceCheck[] = [];
  const total = doc.total / 1e6;

  // 1. El CUFE: en el prototipo basta con que tenga la forma de un CUFE (SHA-384, 96 caracteres).
  const validCufe = /^[0-9a-f]{96}$/i.test(doc.cufe);
  checks.push({
    id: "cufe",
    label: "CUFE válido ante la DIAN",
    alert: "CUFE no válido",
    stamp: "CUFE no válido",
    source: "DIAN (simulado)",
    state: validCufe ? "girada" : "frenada",
    text: validCufe
      ? `La DIAN la reconoce como factura electrónica de ${doc.issuer}`
      : "El CUFE no tiene la forma de uno de la DIAN: no se puede verificar",
  });

  // 2. Que no se haya cobrado antes en otra entrega.
  const before = charged.find((item) => item.cufe.toLowerCase() === doc.cufe.toLowerCase());
  const elsewhere = before && before.delivery !== row.delivery.id;
  const beforeRow = before ? findRow(before.delivery) : undefined;
  checks.push({
    id: "unico",
    label: "CUFE no cobrado antes",
    alert: "Factura repetida",
    stamp: "Factura repetida",
    note: elsewhere && beforeRow ? `Ya cobrada en la entrega ${beforeRow.delivery.n}` : undefined,
    source: "Facturas de la plataforma",
    state: elsewhere ? "frenada" : "girada",
    text: elsewhere
      ? `Ya se cobró el ${dateShort(before.date)} en ${beforeRow ? deliveryLabel(beforeRow) : "otra entrega"}, por ${money(before.total)}`
      : before
        ? "Ya estaba registrada para esta misma entrega: no se cobra dos veces"
        : "Es la primera vez que llega: nadie la ha cobrado",
  });

  // 3. Que la emita el proveedor de la asignación y que esté validado.
  const provider = findProvider(row.assignment.provider);
  const sameIssuer = nitBase(doc.nit) === nitBase(row.assignment.provider);
  const flagged = provider?.checks.find((check) => check.state === "frenada");
  checks.push({
    id: "proveedor",
    label: "Proveedor validado",
    alert: sameIssuer ? "Proveedor atípico" : "Otro proveedor",
    stamp: sameIssuer ? "Proveedor atípico" : "Otro proveedor",
    source: "RUES, DIAN y SECOP",
    state: sameIssuer && provider?.status === "validado" ? "girada" : "frenada",
    text: !sameIssuer
      ? `La emite ${doc.issuer}, pero la entrega es con ${provider?.name ?? "otro proveedor"}`
      : provider?.status === "validado"
        ? `${provider.name} está validado y es el proveedor de la asignación`
        : `${provider?.name ?? doc.issuer} está en revisión${flagged ? `: ${flagged.text.charAt(0).toLowerCase()}${flagged.text.slice(1)}` : ""}`,
  });

  // 4. El precio de cada ítem frente a la mediana de otros proveedores y de SECOP; se informa el peor.
  const priced = doc.lines
    .map((line) => ({ line, ref: priceRefFor(line.description) }))
    .map(({ line, ref }) => ({ line, ref, diff: ref ? line.unitPrice / ref.median - 1 : Infinity }))
    .sort((a, b) => b.diff - a.diff);
  const worst = priced[0];
  if (!worst || !worst.ref) {
    checks.push({
      id: "precio",
      label: "Precio frente a la mediana",
      alert: "Sin precio de referencia",
      stamp: "Sin referencia",
      source: "Facturas de la plataforma y SECOP",
      state: "frenada",
      text: `No hay precio de referencia para «${worst?.line.description ?? "este ítem"}»: lo revisa una persona`,
    });
  } else {
    const { line, ref, diff } = worst;
    const over = diff > PRICE_TOLERANCE;
    const where =
      Math.abs(diff) < 0.005
        ? `en la mediana de ${ref.suppliers} proveedores`
        : `${pct(diff)} ${diff > 0 ? "más" : "menos"} que la mediana de ${pesos(ref.median)} entre ${ref.suppliers} proveedores`;
    checks.push({
      id: "precio",
      label: "Precio frente a la mediana",
      alert: "Sobrecosto",
      source: "Facturas de la plataforma y SECOP",
      state: over ? "frenada" : "girada",
      text: `${over ? "Cobra " : ""}${pesos(line.unitPrice)} por ${ref.per}: ${where}`,
      stamp: `Sobrecosto +${Math.round(diff * 100)} %`,
      note: `Mediana ${pesos(ref.median)}`,
      price: { unitPrice: line.unitPrice, points: ref.points, median: ref.median, suppliers: ref.suppliers, diff, per: ref.per },
    });
  }

  // 5. El cuadre: lo facturado nunca pasa de lo asignado.
  const assigned = assignedOf(row);
  const extra = total - assigned;
  checks.push({
    id: "cuadre",
    label: "Lo facturado no pasa de lo asignado",
    alert: "Facturado de más",
    stamp: `${money(extra > 0 ? extra : 0)} de más`,
    note: `Asignado ${money(assigned)}`,
    source: "Cuadre de la asignación",
    state: extra > 0.0001 ? "frenada" : "girada",
    text:
      extra > 0.0001
        ? `Factura por ${money(total)} y la entrega tiene asignados ${money(assigned)}: ${money(extra)} de más`
        : `Factura por ${money(total)}; la entrega tiene asignados ${money(assigned)}`,
  });

  // 6. La constancia de recibido. Si no viene, no frena: llega con el código de quien recibe.
  checks.push({
    id: "recibido",
    label: "Recibido adjunto",
    alert: "Sin recibido",
    stamp: "Sin recibido",
    source: receipt ? "Adjunto a la factura" : "Recibidos",
    state: receipt ? "girada" : "espera",
    text: receipt ? `Constancia de recibido adjunta: ${receipt}` : "Sin constancia: el recibido llegará con el código de quien recibe",
  });

  return checks;
}

/* ---------- Leer el XML de la factura electrónica (UBL 2.1 de la DIAN) ---------- */

const byName = (root: Element | Document, name: string) => Array.from(root.getElementsByTagNameNS("*", name));
const first = (root: Element | Document, name: string) => byName(root, name)[0];
const textOf = (root: Element | Document | undefined, name: string) =>
  root ? (first(root, name)?.textContent ?? "").trim() : "";
const child = (root: Element, name: string) => Array.from(root.children).find((item) => item.localName === name);

function formatNit(id: string, check: string | null): string {
  if (id.includes("-")) return id;
  const digits = id.replace(/\D/g, "");
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return check ? `${grouped}-${check}` : grouped;
}

export type ParseResult = { ok: true; doc: InvoiceDoc } | { ok: false; error: string };

export function parseInvoiceXml(xml: string): ParseResult {
  const parser = new DOMParser();
  let dom = parser.parseFromString(xml, "application/xml");
  if (dom.getElementsByTagName("parsererror").length > 0) {
    return { ok: false, error: "El archivo no es un XML válido. Sube el XML de la factura electrónica, no el PDF." };
  }

  // La DIAN entrega la factura dentro de un AttachedDocument: la factura va como texto en la descripción.
  if (dom.documentElement.localName === "AttachedDocument") {
    const inner = byName(dom, "Description")
      .map((item) => item.textContent ?? "")
      .find((text) => text.includes("Invoice"));
    if (!inner) return { ok: false, error: "El AttachedDocument no trae la factura adentro." };
    dom = parser.parseFromString(inner.trim(), "application/xml");
    if (dom.getElementsByTagName("parsererror").length > 0) {
      return { ok: false, error: "No pudimos leer la factura que viene dentro del AttachedDocument." };
    }
  }

  const root = dom.documentElement;
  if (root.localName !== "Invoice") {
    return { ok: false, error: "Ese XML no es una factura electrónica (falta el elemento Invoice)." };
  }

  const supplier = first(root, "AccountingSupplierParty");
  const companyId = supplier ? first(supplier, "CompanyID") : undefined;
  const lines = byName(root, "InvoiceLine").map((line) => {
    const item = first(line, "Item");
    const qty = Number(textOf(line, "InvoicedQuantity"));
    const unitPrice = Number(textOf(first(line, "Price"), "PriceAmount"));
    return {
      description: textOf(item, "Description") || textOf(item, "Name") || "Ítem sin descripción",
      qty: Number.isFinite(qty) ? qty : 0,
      unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
    };
  });
  const payable = Number(textOf(first(root, "LegalMonetaryTotal"), "PayableAmount"));
  const doc: InvoiceDoc = {
    number: (child(root, "ID")?.textContent ?? "").trim() || "Sin número",
    cufe: (child(root, "UUID")?.textContent ?? textOf(root, "UUID")).trim(),
    issuer: textOf(supplier, "RegistrationName") || textOf(supplier, "Name") || "Emisor sin nombre",
    nit: companyId ? formatNit((companyId.textContent ?? "").trim(), companyId.getAttribute("schemeID")) : "Sin NIT",
    date: textOf(root, "IssueDate") || new Date().toISOString().slice(0, 10),
    lines,
    total: Number.isFinite(payable) && payable > 0 ? payable : lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0),
  };

  if (!doc.cufe) return { ok: false, error: "La factura no trae CUFE." };
  if (lines.length === 0) return { ok: false, error: "La factura no trae ítems." };
  return { ok: true, doc };
}

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Un XML de ejemplo con la forma de la factura electrónica, para probar la carga. */
export function sampleInvoiceXml(doc: InvoiceDoc): string {
  const [id, check = ""] = doc.nit.split("-");
  const amount = (value: number) => value.toFixed(2);
  const lines = doc.lines
    .map(
      (line, index) => `  <cac:InvoiceLine>
    <cbc:ID>${index + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="94">${line.qty}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="COP">${amount(line.qty * line.unitPrice)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Description>${escapeXml(line.description)}</cbc:Description>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="COP">${amount(line.unitPrice)}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Factura de ejemplo de Tres Llaves (GovTech Hackathon 2026). El proveedor es ficticio. -->
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:UBLVersionID>UBL 2.1</cbc:UBLVersionID>
  <cbc:ID>${escapeXml(doc.number)}</cbc:ID>
  <cbc:UUID schemeName="CUFE-SHA384">${doc.cufe}</cbc:UUID>
  <cbc:IssueDate>${doc.date}</cbc:IssueDate>
  <cbc:DocumentCurrencyCode>COP</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyTaxScheme>
        <cbc:RegistrationName>${escapeXml(doc.issuer)}</cbc:RegistrationName>
        <cbc:CompanyID schemeID="${check}" schemeName="31">${id.replace(/\D/g, "")}</cbc:CompanyID>
      </cac:PartyTaxScheme>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:LegalMonetaryTotal>
    <cbc:PayableAmount currencyID="COP">${amount(doc.total)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${lines}
</Invoice>
`;
}

/* ---------- Alertas recientes (ejemplo) ---------- */

export type AlertKind = "repetida" | "sobrecosto" | "atipico";

export interface RecentAlert {
  id: string;
  kind: AlertKind;
  chip: string;
  headline: string;
  delivery: string;
  detected: string;
  source: string;
  /** Lo que se retuvo, en millones. */
  held: number;
  heldLabel: string;
  facts: { label: string; value: string; tone?: KeyState }[];
  price?: PriceDetail;
}

export const RECENT_ALERTS: RecentAlert[] = [
  {
    id: "carpas-palmar",
    kind: "atipico",
    chip: "Proveedor atípico",
    headline: "Una empresa de 3 meses factura $86 M en carpas",
    delivery: "carpas-palmar-1",
    detected: "2026-12-10T09:20:00",
    source: "RUES, DIAN y SECOP",
    held: 86,
    heldLabel: "retenidos hasta que decida una persona",
    facts: [
      { label: "Se creó", value: "3 de septiembre de 2026, 24 días después del terremoto", tone: "frenada" },
      { label: "Actividad registrada", value: "Venta de motocicletas", tone: "frenada" },
      { label: "Contratos previos con el Estado", value: "Ninguno", tone: "frenada" },
    ],
  },
  {
    id: "agua-tado-sobrecosto",
    kind: "sobrecosto",
    chip: "Sobrecosto",
    headline: "Cobra $27.600 por kit de agua: 38 % sobre la mediana",
    delivery: "agua-tado-4",
    detected: "2026-12-09T15:40:00",
    source: "Facturas de la plataforma y SECOP",
    held: 13.8,
    heldLabel: "retenidos; lo facturado pasa de lo asignado en $3,8 M",
    facts: [],
    price: { unitPrice: 27600, points: [18400, 19300, 19800, 20200, 21000, 22100], median: 20000, suppliers: 6, diff: 0.38, per: "kit" },
  },
  {
    id: "agua-tado-repetida",
    kind: "repetida",
    chip: "Factura repetida",
    headline: "Llegó otra vez una factura que ya se había pagado",
    delivery: "agua-tado-4",
    detected: "2026-12-08T11:05:00",
    source: "Facturas de la plataforma",
    held: 10,
    heldLabel: "que se iban a pagar dos veces",
    facts: [
      { label: "Factura", value: `FE-2207 · CUFE ${shortCufe(CUFE.aguaTado2)}` },
      { label: "Ya se cobró", value: "26 de noviembre, en la entrega 2", tone: "frenada" },
      { label: "Ahora llegó para", value: "La entrega 4, con el mismo CUFE", tone: "frenada" },
    ],
  },
];
