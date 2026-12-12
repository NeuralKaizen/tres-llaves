// Lo que nos importa de la DIAN para girar: que la factura exista, a quién se le debe pagar hoy
// (el tenedor legítimo cambia si la factura se vendió o se endosó) y sus eventos RADIAN:
// 031 es un reclamo del comprador y 032 es el recibo del bien o del servicio.
// Sirve en el servidor (la ruta /api/dian) y en el navegador (los chequeos antes de girar).

export interface DianEvent {
  code: string;
  name: string;
  date: string;
}

export type DianAnswer =
  | { source: "simulado" }
  | { source: "caido"; error: string }
  | {
      source: "dian";
      found: boolean;
      issuerNit: string | null;
      holder: { nit: string; name: string } | null;
      /** Evento 031: el comprador reclamó la factura. */
      claimed: boolean;
      /** Evento 032: el comprador registró que recibió el bien o el servicio. */
      received: boolean;
      events: DianEvent[];
    };

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose => typeof value === "object" && value !== null;
const digits = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value).replace(/\D/g, "") : "");
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function firstObject(raw: Loose, keys: string[]): Loose | null {
  for (const key of keys) {
    const value = raw[key];
    if (isObject(value)) return value;
  }
  return null;
}

const nitOf = (party: Loose | null) => (party ? digits(party.nit ?? party.document_number ?? party.id) : "");
const nameOf = (party: Loose | null) =>
  party ? text(party.name) || text(party.business_name) || text(party.registration_name) || text(party.legal_name) : "";

/**
 * Pasa la respuesta de Croma a lo que usamos. Los nombres de los campos salen de la descripción del
 * endpoint; probarlo con una factura real antes de confiar en el tenedor legítimo.
 */
export function normalizeDian(raw: unknown): DianAnswer {
  if (!isObject(raw)) return { source: "caido", error: "La DIAN respondió algo que no entendemos" };
  if (raw.found === false) {
    return { source: "dian", found: false, issuerNit: null, holder: null, claimed: false, received: false, events: [] };
  }

  const issuer = firstObject(raw, ["issuer", "emisor"]);
  const holder = firstObject(raw, ["legitimate_holder", "current_legitimate_holder", "current_holder", "holder"]);
  const events: DianEvent[] = (Array.isArray(raw.events) ? raw.events : []).filter(isObject).map((event) => ({
    code: digits(event.code).padStart(3, "0"),
    name: text(event.name) || text(event.description),
    date: text(event.date) || text(event.issued_at),
  }));
  const codes = new Set(events.map((event) => event.code));

  return {
    source: "dian",
    found: true,
    issuerNit: nitOf(issuer) || null,
    holder: nitOf(holder) ? { nit: nitOf(holder), name: nameOf(holder) } : null,
    claimed: codes.has("031"),
    received: codes.has("032"),
    events,
  };
}
