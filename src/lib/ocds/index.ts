// Los datos de Tres Llaves en el Estándar de Datos de Contrataciones Abiertas (OCDS 1.1), el mismo formato en
// que Colombia Compra Eficiente publica el SECOP. Cada asignación es un proceso de contratación (un `ocid`):
// la convocatoria es el `tender`, la oferta elegida el `award` y el `contract`, cada entrega un hito de entrega,
// cada llave un hito de aprobación y cada giro una transacción. Función pura: sirve en el servidor
// (/api/ocds, con los datos de ejemplo) y en el navegador (con lo que pasó en la demo).
//
// Correspondencia completa y cómo se validó contra el esquema oficial: docs/datos-abiertos.md.

import { nitBase, type Giro } from "@/lib/giros/revisar";
import { KEYS, rubroName, type KeyStatus } from "@/lib/llaves";
import { findActor, type Pago, type Vista } from "@/lib/vista";

/**
 * Prefijo del `ocid`. Hay que registrarlo con el equipo de OCDS (data@open-contracting.org) antes de publicar en
 * serio; mientras tanto, este marca que los datos son de la demo.
 */
export const OCID_PREFIX = process.env.OCDS_PREFIX || "ocds-tl0000";
export const OCDS_VERSION = "1.1";
const COP = "COP";

/* ---------- Tipos: lo que usamos del esquema de OCDS 1.1 ---------- */

export interface Value {
  amount: number;
  currency: typeof COP;
}

export interface OrganizationReference {
  id: string;
  name: string;
}

export interface Organization extends OrganizationReference {
  identifier?: { scheme: string; id: string; legalName: string };
  roles: string[];
}

export interface Item {
  id: string;
  description: string;
  quantity: number;
  unit: { name: string; value?: Value };
}

export interface Milestone {
  id: string;
  title: string;
  type: "delivery" | "approval" | "payment";
  code?: string;
  description?: string;
  dueDate?: string;
  dateMet?: string;
  status: "scheduled" | "met" | "notMet" | "partiallyMet";
}

export interface Transaction {
  id: string;
  date: string;
  value: Value;
  payer: OrganizationReference;
  payee: OrganizationReference;
  uri?: string;
}

export interface Document {
  id: string;
  title: string;
  description?: string;
  url?: string;
  datePublished?: string;
  format?: string;
  language?: string;
}

export interface Release {
  ocid: string;
  id: string;
  date: string;
  tag: string[];
  initiationType: "tender";
  language: "es";
  parties: Organization[];
  buyer: OrganizationReference;
  planning: { rationale: string; budget: { id: string; description: string; amount: Value } };
  tender?: {
    id: string;
    title: string;
    status: "active" | "complete";
    items: Item[];
    value: Value;
    procurementMethod: "selective";
    procurementMethodDetails: string;
    mainProcurementCategory: "goods";
    tenderPeriod: { startDate: string; endDate: string };
    numberOfTenderers: number;
    tenderers: OrganizationReference[];
  };
  awards?: { id: string; title: string; status: "active"; date: string; value: Value; suppliers: OrganizationReference[]; items: Item[] }[];
  contracts?: {
    id: string;
    awardID: string;
    title: string;
    status: "active" | "terminated";
    dateSigned: string;
    value: Value;
    items: Item[];
    implementation: { milestones: Milestone[]; transactions: Transaction[]; documents: Document[] };
  }[];
}

export interface ReleasePackage {
  uri: string;
  version: typeof OCDS_VERSION;
  publishedDate: string;
  publisher: { name: string; uri: string };
  releases: Release[];
}

/* ---------- Ayudas ---------- */

/** Las fechas de la demo son días: al mediodía de Bogotá, para que el día no cambie al pasar a UTC. */
const dia = (day: string) => (day.length === 10 ? `${day}T12:00:00-05:00` : day);
/** Montos de la demo en millones a pesos enteros. */
const pesos = (millions: number): Value => ({ amount: Math.round(millions * 1e6), currency: COP });
const latest = (dates: (string | undefined)[]) =>
  dates
    .filter((date): date is string => Boolean(date))
    .map(dia)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())
    .at(-1)!;

const actorRef = (id: string): OrganizationReference => ({ id: `TL-ACTOR-${id}`, name: findActor(id)?.name ?? id });
const empresaRef = (nit: string, name: string): OrganizationReference => ({ id: `CO-NIT-${nitBase(nit)}`, name });

const KEY_STATUS: Record<KeyStatus["state"], Milestone["status"]> = { girada: "met", frenada: "notMet", espera: "scheduled" };

/* ---------- Un proceso: una asignación ---------- */

function releaseDe(view: Vista, pagos: Pago[], giros: Map<string, Giro>, base: string): Release {
  const { asignacion } = pagos[0];
  const emergencia = view.emergencia;
  const ocid = `${OCID_PREFIX}-${emergencia.code}-${asignacion.id}`;
  const page = (pago: Pago) => `${base}/emergencias/${emergencia.id}/pagos/${pago.entrega.folio}`;
  const provider = pagos[0].provider;
  const buyer = actorRef(asignacion.buyer);
  const supplier = empresaRef(asignacion.provider, provider?.name ?? `NIT ${asignacion.provider}`);
  const convocatoria = asignacion.convocatoria ? view.convocatorias.find((item) => item.id === asignacion.convocatoria) : undefined;
  const necesidad = view.necesidades.find((item) => item.id === asignacion.necesidad);
  const rubro = view.rubros.find((item) => item.id === asignacion.rubro);
  const municipio = pagos[0].municipio?.name ?? asignacion.municipio;
  const qty = pagos.reduce((sum, pago) => sum + pago.entrega.qty, 0);
  const amount = pagos.reduce((sum, pago) => sum + pago.entrega.amount, 0);
  const item = (quantity: number, unitPrice: number): Item => ({
    id: "1",
    description: asignacion.item,
    quantity,
    unit: { name: asignacion.unit, value: { amount: unitPrice, currency: COP } },
  });

  /* Quiénes participan */
  const parties = new Map<string, Organization>();
  const addParty = (ref: OrganizationReference, roles: string[], nit?: string) => {
    const current = parties.get(ref.id);
    if (current) {
      current.roles = [...new Set([...current.roles, ...roles])];
      return;
    }
    parties.set(ref.id, { ...ref, ...(nit ? { identifier: { scheme: "CO-NIT", id: nitBase(nit), legalName: ref.name } } : {}), roles });
  };
  addParty(buyer, ["buyer", "procuringEntity", "payer"]);
  addParty(supplier, ["supplier"], asignacion.provider);
  const tenderers = convocatoria?.ofertas.map((oferta) => empresaRef(oferta.provider, oferta.supplier?.name ?? `NIT ${oferta.provider}`)) ?? [];
  for (const [index, ref] of tenderers.entries()) addParty(ref, ["tenderer"], convocatoria!.ofertas[index].provider);

  /* La ejecución: entregas, llaves, giros y facturas */
  const milestones: Milestone[] = [];
  const transactions: Transaction[] = [];
  const documents: Document[] = [];
  for (const pago of pagos) {
    const { entrega } = pago;
    const received = entrega.received;
    milestones.push({
      id: `${entrega.folio}-entrega`,
      title: `Entrega ${entrega.n}: ${entrega.qty.toLocaleString("es-CO")} ${asignacion.unit}`,
      type: "delivery",
      code: entrega.folio,
      status: received ? (received.qty >= entrega.qty ? "met" : "partiallyMet") : "scheduled",
      ...(received ? { dateMet: dia(received.date), description: `${received.by} confirmó ${received.qty.toLocaleString("es-CO")} ${asignacion.unit}` } : {}),
    });
    for (const key of KEYS) {
      const status = pago.keys[key.id];
      milestones.push({
        id: `${entrega.folio}-llave-${key.id}`,
        title: `Llave de ${key.name}`,
        type: "approval",
        code: `${entrega.folio}-${key.id}`,
        status: KEY_STATUS[status.state],
        description: status.checks.map((check) => (check.source ? `${check.text} (${check.source})` : check.text)).join(". "),
      });
    }
    const giro = giros.get(entrega.id);
    const rejected = pago.rejected ? entrega.decision : undefined;
    milestones.push({
      id: `${entrega.folio}-giro`,
      title: `Giro del pago ${entrega.folio}`,
      type: "payment",
      code: entrega.folio,
      status: giro?.state === "pagado" ? "met" : giro || rejected ? "notMet" : "scheduled",
      ...(giro?.state === "pagado" ? { dateMet: dia(giro.at) } : {}),
      ...(rejected ? { description: `${rejected.by} lo rechazó: ${rejected.note}` } : giro && giro.state !== "pagado" ? { description: giro.reason } : {}),
    });
    if (giro?.state === "pagado") {
      const payee = empresaRef(giro.payee.nit, giro.payee.name);
      addParty(payee, ["payee"], giro.payee.nit);
      transactions.push({ id: giro.comprobante ?? entrega.folio, date: dia(giro.at), value: pesos(giro.amount), payer: buyer, payee, uri: page(pago) });
    }
    if (entrega.invoice) {
      documents.push({
        id: entrega.invoice.number,
        title: `Factura electrónica ${entrega.invoice.number} (${entrega.folio})`,
        description: `CUFE ${entrega.invoice.cufe}`,
        url: page(pago),
        datePublished: dia(entrega.invoice.date),
        format: "text/html",
        language: "es",
      });
    }
  }

  const allPaid = pagos.every((pago) => pago.rejected || giros.get(pago.entrega.id)?.state === "pagado");
  const date = latest([
    asignacion.date,
    ...pagos.flatMap((pago) => [pago.entrega.invoice?.date, pago.entrega.received?.date, pago.entrega.decision?.date, giros.get(pago.entrega.id)?.at]),
  ]);
  const award = `${asignacion.id}-adjudicacion`;

  return {
    ocid,
    id: `${ocid}-${date.slice(0, 10)}`,
    date,
    tag: [...(convocatoria ? ["tender"] : []), "award", "contract", "implementation"],
    initiationType: "tender",
    language: "es",
    parties: [...parties.values()],
    buyer,
    planning: {
      rationale: necesidad
        ? `${necesidad.qty.toLocaleString("es-CO")} ${necesidad.unit} para ${necesidad.families.toLocaleString("es-CO")} familias de ${municipio}. Fuente: ${necesidad.source}`
        : `${asignacion.title}`,
      budget: {
        id: `${emergencia.code}-${asignacion.rubro}`,
        description: `Rubro de ${rubroName(asignacion.rubro).toLowerCase()} de la emergencia «${emergencia.name}». ${emergencia.legal}. El monto es el tope del rubro hoy (cupo dinámico).`,
        amount: pesos(rubro?.tope ?? 0),
      },
    },
    ...(convocatoria
      ? {
          tender: {
            id: convocatoria.id,
            title: `${convocatoria.item} para ${municipio}`,
            status: convocatoria.status === "abierta" ? "active" : "complete",
            items: [item(convocatoria.qty, convocatoria.refPrice)],
            value: { amount: Math.round(convocatoria.qty * convocatoria.refPrice), currency: COP },
            procurementMethod: "selective",
            procurementMethodDetails: "Convocatoria de emergencia abierta solo a proveedores validados en Tres Llaves (RUES, DIAN, SECOP y antecedentes)",
            mainProcurementCategory: "goods",
            tenderPeriod: { startDate: dia(convocatoria.opened), endDate: dia(convocatoria.closes) },
            numberOfTenderers: tenderers.length,
            tenderers,
          },
        }
      : {}),
    awards: [{ id: award, title: asignacion.title, status: "active", date: dia(asignacion.date), value: pesos(amount), suppliers: [supplier], items: [item(qty, asignacion.unitPrice)] }],
    contracts: [
      {
        id: `${asignacion.id}-contrato`,
        awardID: award,
        title: asignacion.title,
        status: allPaid ? "terminated" : "active",
        dateSigned: dia(asignacion.date),
        value: pesos(amount),
        items: [item(qty, asignacion.unitPrice)],
        implementation: { milestones, transactions, documents },
      },
    ],
  };
}

/* ---------- Una convocatoria que todavía no se asigna ---------- */

function convocatoriaAbierta(view: Vista, convocatoria: Vista["convocatorias"][number]): Release {
  const emergencia = view.emergencia;
  const ocid = `${OCID_PREFIX}-${emergencia.code}-${convocatoria.id}`;
  const date = latest([convocatoria.opened, ...convocatoria.ofertas.map((oferta) => oferta.date)]);
  const buyer = actorRef(convocatoria.buyer);
  const necesidad = convocatoria.necesidadVista;
  const municipio = necesidad?.municipioName ?? "el territorio";
  const tenderers = convocatoria.ofertas.map((oferta) => empresaRef(oferta.provider, oferta.supplier?.name ?? `NIT ${oferta.provider}`));
  const rubro = convocatoria.rubro ? view.rubros.find((item) => item.id === convocatoria.rubro) : undefined;
  return {
    ocid,
    id: `${ocid}-${date.slice(0, 10)}`,
    date,
    tag: ["tender"],
    initiationType: "tender",
    language: "es",
    parties: [
      { ...buyer, roles: ["buyer", "procuringEntity"] },
      ...tenderers.map((ref, index) => ({
        ...ref,
        identifier: { scheme: "CO-NIT", id: nitBase(convocatoria.ofertas[index].provider), legalName: ref.name },
        roles: ["tenderer"],
      })),
    ],
    buyer,
    planning: {
      rationale: necesidad
        ? `${necesidad.qty.toLocaleString("es-CO")} ${necesidad.unit} para ${necesidad.families.toLocaleString("es-CO")} familias de ${municipio}. Fuente: ${necesidad.source}`
        : convocatoria.item,
      budget: {
        id: `${emergencia.code}-${convocatoria.rubro ?? "sin-rubro"}`,
        description: `${convocatoria.rubro ? `Rubro de ${rubroName(convocatoria.rubro).toLowerCase()}` : "Sin rubro"} de la emergencia «${emergencia.name}». ${emergencia.legal}. El monto es el tope del rubro hoy (cupo dinámico).`,
        amount: pesos(rubro?.tope ?? 0),
      },
    },
    tender: {
      id: convocatoria.id,
      title: `${convocatoria.item} para ${municipio}`,
      status: convocatoria.status === "abierta" ? "active" : "complete",
      items: [{ id: "1", description: convocatoria.item, quantity: convocatoria.qty, unit: { name: convocatoria.unit, value: { amount: convocatoria.refPrice, currency: COP } } }],
      value: { amount: Math.round(convocatoria.qty * convocatoria.refPrice), currency: COP },
      procurementMethod: "selective",
      procurementMethodDetails: "Convocatoria de emergencia abierta solo a proveedores validados en Tres Llaves (RUES, DIAN, SECOP y antecedentes)",
      mainProcurementCategory: "goods",
      tenderPeriod: { startDate: dia(convocatoria.opened), endDate: dia(convocatoria.closes) },
      numberOfTenderers: tenderers.length,
      tenderers,
    },
  };
}

/* ---------- El paquete ---------- */

export interface OpcionesOcds {
  /** El origen del sitio, para las URL: https://tres-llaves.example */
  base: string;
  /** Cuándo se publica, en ISO. */
  publicadoEn: string;
  /** La URL de este paquete. */
  uri: string;
}

/** Un paquete de releases con todas las asignaciones de una o varias emergencias. */
export function paqueteOcds(views: Vista[], giros: Giro[], { base, publicadoEn, uri }: OpcionesOcds): ReleasePackage {
  const byEntrega = new Map(giros.map((giro) => [giro.entrega, giro]));
  const releases = views.flatMap((view) => {
    const byAsignacion = new Map<string, Pago[]>();
    for (const pago of view.pagos) byAsignacion.set(pago.asignacion.id, [...(byAsignacion.get(pago.asignacion.id) ?? []), pago]);
    const asignadas = new Set(view.pagos.map((pago) => pago.asignacion.convocatoria).filter(Boolean));
    return [
      ...[...byAsignacion.values()].map((pagos) => releaseDe(view, pagos, byEntrega, base)),
      // Las convocatorias que nadie ha asignado: el mercado abierto de la emergencia.
      ...view.convocatorias.filter((item) => !asignadas.has(item.id)).map((item) => convocatoriaAbierta(view, item)),
    ];
  });
  return {
    uri,
    version: OCDS_VERSION,
    publishedDate: publicadoEn,
    publisher: { name: "Tres Llaves (prototipo del GovTech Hackathon 2026)", uri: base },
    releases,
  };
}
