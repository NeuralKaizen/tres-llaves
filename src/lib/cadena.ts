// La bitácora de giros es una cadena: cada registro guarda el hash del anterior. Si alguien cambia
// un registro viejo (un monto, un beneficiario), su hash deja de cuadrar y la cadena se rompe ahí.
// No es el CUFE: el CUFE identifica la factura y lo calcula el proveedor; este hash es nuestro.

/** Hash del primer registro: no hay nada antes. */
export const GENESIS = "0".repeat(64);

export type GiroState = "ordenado" | "pagado" | "retenido" | "rechazado";

export interface GiroEvent {
  /** Posición en la bitácora, desde 1. */
  seq: number;
  at: string;
  giro: string;
  state: GiroState;
  who: string;
  what: string;
  /** En millones. */
  amount: number;
  /** NIT de quien recibe la plata. */
  payee: string;
  cufe: string;
  /** Hash del registro anterior. */
  prev: string;
  hash: string;
}

export type Unsealed = Omit<GiroEvent, "hash">;

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// El orden de los campos es fijo: si cambiara, los hashes viejos dejarían de cuadrar.
const payloadOf = (event: Unsealed) =>
  JSON.stringify([event.seq, event.at, event.giro, event.state, event.who, event.what, event.amount, event.payee, event.cufe, event.prev]);

export async function seal(event: Unsealed): Promise<GiroEvent> {
  return { ...event, hash: await sha256(payloadOf(event)) };
}

export type ChainCheck = { ok: true; count: number } | { ok: false; seq: number; why: string };

/** Recalcula la cadena desde el principio y dice dónde se rompe, si se rompe. */
export async function verifyChain(ledger: GiroEvent[]): Promise<ChainCheck> {
  let prev = GENESIS;
  for (const [index, event] of ledger.entries()) {
    if (event.seq !== index + 1) return { ok: false, seq: event.seq, why: "Falta un registro o cambió el orden" };
    if (event.prev !== prev) return { ok: false, seq: event.seq, why: "No apunta al registro anterior" };
    if ((await sha256(payloadOf(event))) !== event.hash) {
      return { ok: false, seq: event.seq, why: "Su contenido cambió después de registrarse" };
    }
    prev = event.hash;
  }
  return { ok: true, count: ledger.length };
}

export const shortHash = (hash: string) => `${hash.slice(0, 10)}…${hash.slice(-4)}`;
