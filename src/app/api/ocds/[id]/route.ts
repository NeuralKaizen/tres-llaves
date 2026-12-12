import { isEmergenciaId } from "@/lib/datos";
import { paqueteDeEjemplo, responder } from "@/lib/ocds/ejemplos";

// Una emergencia en OCDS 1.1. Ver /api/ocds y docs/datos-abiertos.md.
export async function GET(request: Request, { params }: RouteContext<"/api/ocds/[id]">) {
  const { id } = await params;
  if (!isEmergenciaId(id)) return Response.json({ error: `No hay una emergencia ${id}` }, { status: 404 });
  return responder(paqueteDeEjemplo([id], request), `tres-llaves-ocds-${id}`, request);
}
