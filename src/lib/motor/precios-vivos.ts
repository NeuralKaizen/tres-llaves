// La base de precios en vivo: la página arranca con la copia local y, si /api/precios responde, toma las filas
// de ClickHouse. Si la ruta falla, sigue con la copia local y lo dice. Sin "use client" a propósito: `vista()`
// lee `baseActual()` también en el servidor, donde siempre es la copia local. Por eso este archivo no importa
// nada de React: el hook `usePrecios` está en ./usar-precios.ts. Si un módulo del servidor llega a algo que
// importa un hook, Next no compila esa ruta.

import { BASE_LOCAL, type OrigenBase, type PrecioRef } from "./precios";

export interface BaseViva {
  rows: PrecioRef[];
  origen: OrigenBase;
  /** Lo que tardó ClickHouse en responder, en milisegundos. */
  ms?: number;
  /** Por qué se usa la copia local, si ClickHouse no respondió. */
  aviso?: string;
}

const LOCAL: BaseViva = { rows: BASE_LOCAL, origen: "local" };

let state: BaseViva = LOCAL;
let asked = false;
const listeners = new Set<() => void>();

async function load() {
  if (asked) return;
  asked = true;
  try {
    const response = await fetch("/api/precios", { cache: "no-store" });
    const payload = (await response.json()) as { estado?: string; data?: PrecioRef[]; ms?: number; mensaje?: string };
    if (payload.estado !== "ok" || !Array.isArray(payload.data) || payload.data.length === 0) {
      state = { ...LOCAL, aviso: payload.mensaje ?? "ClickHouse no respondió" };
    } else {
      state = { rows: payload.data, origen: "clickhouse", ms: payload.ms };
    }
  } catch {
    state = { ...LOCAL, aviso: "Sin conexión con el servidor" };
  }
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => {
    listeners.delete(listener);
  };
}

/** La base de precios que usan las revisiones en este momento. */
export const baseActual = (): BaseViva => state;

/** La copia local, la que se usa en el servidor y en el primer render. */
export const baseLocal = (): BaseViva => LOCAL;
