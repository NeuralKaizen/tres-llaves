// La base de precios en vivo: la página arranca con la copia local y, si /api/precios responde, toma las filas
// de ClickHouse. Si la ruta falla, sigue con la copia local y lo dice. Sin "use client" a propósito: `vista()`
// lee `baseActual()` también en el servidor, donde siempre es la copia local; el hook solo se usa en el navegador.

import { useSyncExternalStore } from "react";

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

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => {
    listeners.delete(listener);
  };
}

/** La base de precios que usan las revisiones en este momento. */
export const baseActual = (): BaseViva => state;

/** La base de precios, con su origen. En el servidor y en el primer render es la copia local. */
export function usePrecios(): BaseViva {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOCAL,
  );
}
