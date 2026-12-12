// El paquete OCDS con los datos de ejemplo, para las rutas del servidor. Allá no se puede importar
// src/lib/demo.ts (usa hooks de React), así que el estado vacío de la demo se repite aquí.

import { DEFAULT_EMERGENCIA, EMERGENCIAS, type EmergenciaId } from "@/lib/datos";
import type { DemoState } from "@/lib/demo";
import { girosHistoricos } from "@/lib/giros/revisar";
import { vistaOf } from "@/lib/vista";

import { paqueteOcds, type ReleasePackage } from "./index";

/** Lo mismo que `EMPTY` en src/lib/demo.ts. Si agregas un campo a `DemoState`, el typecheck te pide ponerlo aquí. */
export const SOLO_EJEMPLOS: DemoState = {
  session: null,
  emergencia: DEFAULT_EMERGENCIA,
  keys: {},
  entregas: {},
  aportes: [],
  pcts: {},
  providers: [],
  convocatorias: [],
  closed: [],
  ofertas: [],
  asignaciones: [],
  donations: [],
  log: [],
  giros: {},
  ledger: [],
};

/** El paquete de una emergencia, o de todas si no se dice cuál. */
export function paqueteDeEjemplo(ids: EmergenciaId[], request: Request): ReleasePackage {
  const url = new URL(request.url);
  const views = EMERGENCIAS.filter((emergencia) => ids.includes(emergencia.id)).map((emergencia) => vistaOf(emergencia.id, SOLO_EJEMPLOS));
  const giros = girosHistoricos(views.flatMap((view) => view.pagos));
  return paqueteOcds(views, giros, { base: url.origin, publicadoEn: new Date().toISOString(), uri: `${url.origin}${url.pathname}` });
}

/** La respuesta: JSON, o archivo para descargar con `?descargar=1`. */
export function responder(paquete: ReleasePackage, nombre: string, request: Request): Response {
  const descargar = new URL(request.url).searchParams.has("descargar");
  return new Response(JSON.stringify(paquete, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      ...(descargar ? { "content-disposition": `attachment; filename="${nombre}.json"` } : {}),
    },
  });
}
