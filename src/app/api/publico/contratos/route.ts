import { contratos, type FiltroContratos } from "@/lib/publico";

export const dynamic = "force-dynamic";

// /api/publico/contratos?municipio=66001&q=vivienda&directo=1&orden=valor&limite=20&desde=0
// clase=urgencia trae los de urgencia manifiesta que no mencionan el sismo.
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const flag = (name: string) => (params.has(name) ? params.get(name) === "1" : undefined);
  const filtro: FiltroContratos = {
    municipio: params.get("municipio") ?? undefined,
    departamento: params.get("departamento") ?? undefined,
    clase: params.get("clase") === "urgencia" ? "urgencia" : "sismo",
    directo: flag("directo"),
    q: params.get("q") ?? undefined,
    orden: params.get("orden") === "valor" ? "valor" : "fecha",
    limite: Number(params.get("limite") ?? 50),
    desde: Number(params.get("desde") ?? 0),
  };
  return Response.json(contratos(filtro), { headers: { "cache-control": "public, max-age=300" } });
}
