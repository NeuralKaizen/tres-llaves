// La bitácora de giros es una cadena: cada registro guarda la huella (SHA-256) del anterior. Si alguien cambia
// un registro viejo (un monto, un beneficiario), su huella deja de cuadrar y la cadena se rompe ahí.
// A diferencia de la bitácora general (src/lib/motor/cadena.ts), aquí las huellas se guardan cuando el giro
// pasa: comprobar es recalcularlas y compararlas con las guardadas. No es el CUFE: el CUFE identifica la
// factura y lo calcula el proveedor; esta huella es nuestra.

import { GENESIS, sha256 } from "@/lib/motor/cadena";

export { GENESIS };

/** Un giro: pagado (salió la plata), retenido (espera a una persona) o rechazado (no puede salir). */
export type GiroState = "pagado" | "retenido" | "rechazado";

export interface GiroEvent {
  /** Posición en la bitácora, desde 1. */
  seq: number;
  at: string;
  /** El folio del pago, como TL-TER-0103. */
  giro: string;
  state: GiroState;
  who: string;
  what: string;
  /** En millones. */
  amount: number;
  /** NIT de quien recibe la plata. */
  payee: string;
  cufe: string;
  /** Huella del registro anterior. */
  prev: string;
  hash: string;
}

export type Unsealed = Omit<GiroEvent, "hash">;

// El orden de los campos es fijo: si cambiara, las huellas viejas dejarían de cuadrar.
const payloadOf = (event: Unsealed) =>
  JSON.stringify([event.seq, event.at, event.giro, event.state, event.who, event.what, event.amount, event.payee, event.cufe, event.prev]);

export function seal(event: Unsealed): GiroEvent {
  return { ...event, hash: sha256(payloadOf(event)) };
}

/** Agrega un registro al final de la bitácora, encadenado al último. */
export function append(ledger: GiroEvent[], event: Omit<Unsealed, "seq" | "prev">): GiroEvent[] {
  return [...ledger, seal({ ...event, seq: ledger.length + 1, prev: ledger.at(-1)?.hash ?? GENESIS })];
}

export type ChainCheck = { ok: true; count: number } | { ok: false; seq: number; why: string };

/** Recalcula la cadena desde el principio y dice dónde se rompe, si se rompe. */
export function verifyChain(ledger: GiroEvent[]): ChainCheck {
  let prev = GENESIS;
  for (const [index, event] of ledger.entries()) {
    if (event.seq !== index + 1) return { ok: false, seq: event.seq, why: "Falta un registro o cambió el orden" };
    if (event.prev !== prev) return { ok: false, seq: event.seq, why: "No apunta al registro anterior" };
    if (sha256(payloadOf(event)) !== event.hash) return { ok: false, seq: event.seq, why: "Su contenido cambió después de registrarse" };
    prev = event.hash;
  }
  return { ok: true, count: ledger.length };
}

export const shortHash = (hash: string) => `${hash.slice(0, 10)}…${hash.slice(-4)}`;
