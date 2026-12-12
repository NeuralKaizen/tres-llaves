import { prueba } from "@/lib/publico/prueba";

// «¿Y si hubiera existido?»: los contratos reales del terremoto pasados por las reglas de Tres Llaves que se
// pueden comprobar con datos públicos. Qué se habría frenado, qué habría pedido justificación y por qué regla.
export function GET() {
  return Response.json(prueba(), { headers: { "cache-control": "public, max-age=300" } });
}
