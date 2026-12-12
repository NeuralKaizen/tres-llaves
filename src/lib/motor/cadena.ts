// La bitácora encadenada: cada registro lleva la huella SHA-256 del anterior. Si alguien cambia, borra o
// reordena un registro, las huellas que siguen dejan de coincidir. Función pura: sirve en el servidor y en el navegador.

/** SHA-256 síncrono (FIPS 180-4), para encadenar sin esperar a `crypto.subtle`. */
export function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const K: number[] = [];
  const H: number[] = [];
  for (let candidate = 2, count = 0; count < 64; candidate++) {
    let prime = true;
    for (let d = 2; d * d <= candidate; d++) {
      if (candidate % d === 0) {
        prime = false;
        break;
      }
    }
    if (!prime) continue;
    if (count < 8) H[count] = (Math.sqrt(candidate) * 2 ** 32) | 0;
    K[count++] = (Math.cbrt(candidate) * 2 ** 32) | 0;
  }

  const length = bytes.length;
  const padded = new Uint8Array((((length + 8) >> 6) + 1) << 6);
  padded.set(bytes);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((length * 8) / 2 ** 32));
  view.setUint32(padded.length - 4, (length * 8) >>> 0);

  const rotr = (value: number, by: number) => (value >>> by) | (value << (32 - by));
  const h = H.slice();
  const w = new Int32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0;
    h[1] = (h[1] + b) | 0;
    h[2] = (h[2] + c) | 0;
    h[3] = (h[3] + d) | 0;
    h[4] = (h[4] + e) | 0;
    h[5] = (h[5] + f) | 0;
    h[6] = (h[6] + g) | 0;
    h[7] = (h[7] + hh) | 0;
  }
  return h.map((value) => (value >>> 0).toString(16).padStart(8, "0")).join("");
}

export interface Registro {
  at: string;
  who: string;
  what: string;
}

export interface Eslabon<T extends Registro> {
  registro: T;
  /** Posición en la cadena, desde 1 (el más antiguo). */
  n: number;
  /** Huella del registro anterior; "GENESIS" en el primero. */
  prev: string;
  hash: string;
}

export const GENESIS = "GENESIS";

const huella = (prev: string, n: number, registro: Registro) => sha256(`${prev}|${JSON.stringify([n, registro.at, registro.who, registro.what])}`);

/** Encadena los registros del más antiguo al más reciente y los devuelve en el mismo orden en que llegaron. */
export function encadenar<T extends Registro>(registros: T[]): Eslabon<T>[] {
  const orden = registros.map((registro, index) => ({ registro, index })).sort((a, b) => a.registro.at.localeCompare(b.registro.at) || b.index - a.index);
  const out = new Array<Eslabon<T>>(registros.length);
  let prev = GENESIS;
  orden.forEach(({ registro, index }, position) => {
    const n = position + 1;
    const hash = huella(prev, n, registro);
    out[index] = { registro, n, prev, hash };
    prev = hash;
  });
  return out;
}

/** Vuelve a calcular cada huella. Si una no coincide, dice en cuál registro se rompe la cadena. */
export function verificar<T extends Registro>(cadena: Eslabon<T>[]): { ok: true; n: number; ultima: string } | { ok: false; rompe: number } {
  const orden = [...cadena].sort((a, b) => a.n - b.n);
  let prev = GENESIS;
  for (const eslabon of orden) {
    if (eslabon.prev !== prev || eslabon.hash !== huella(prev, eslabon.n, eslabon.registro)) return { ok: false, rompe: eslabon.n };
    prev = eslabon.hash;
  }
  return { ok: true, n: orden.length, ultima: prev };
}
