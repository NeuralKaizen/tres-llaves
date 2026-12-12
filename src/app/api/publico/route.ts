import { CONTEXTO, DECRETOS, DEPARTAMENTOS_EN_ZONA, EPICENTRO, SISMO, resumen } from "@/lib/publico";

// Totales para los contadores, departamentos, proveedores, semanas, fuentes y cifras de contexto.
// Las listas largas (municipios y contratos) van en sus propias rutas.
export function GET() {
  return Response.json(
    { ...resumen(), contexto: CONTEXTO, zona: { sismo: SISMO, epicentro: EPICENTRO, departamentos: DEPARTAMENTOS_EN_ZONA, decretos: DECRETOS } },
    { headers: { "cache-control": "public, max-age=300" } },
  );
}
