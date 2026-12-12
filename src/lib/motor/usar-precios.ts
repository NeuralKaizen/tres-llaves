"use client";

// El hook de la base de precios en vivo. Va aparte de ./precios-vivos.ts para que `vista()` se pueda usar en el
// servidor (rutas como /api/ocds): allá no se puede importar nada que use hooks de React.

import { useSyncExternalStore } from "react";

import { baseActual, baseLocal, subscribe, type BaseViva } from "./precios-vivos";

/** La base de precios, con su origen. En el servidor y en el primer render es la copia local. */
export function usePrecios(): BaseViva {
  return useSyncExternalStore(subscribe, baseActual, baseLocal);
}
