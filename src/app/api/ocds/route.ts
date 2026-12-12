import { EMERGENCIAS } from "@/lib/datos";
import { paqueteDeEjemplo, responder } from "@/lib/ocds/ejemplos";

// Todas las emergencias en OCDS 1.1: un release por asignación. Con los datos de ejemplo; lo que se hace en la
// demo vive en el navegador y se descarga desde Coordinación → Giros.
export function GET(request: Request) {
  return responder(paqueteDeEjemplo(EMERGENCIAS.map((emergencia) => emergencia.id), request), "tres-llaves-ocds", request);
}
