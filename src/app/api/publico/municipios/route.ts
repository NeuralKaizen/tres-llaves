import { municipios, type FiltroMunicipios } from "@/lib/publico";

export const dynamic = "force-dynamic";

const ORDERS = new Set(["valor", "porHabitante", "contratos", "poblacion", "ipm"]);

// /api/publico/municipios?departamento=27&zona=1&conContratos=1&orden=porHabitante
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const orden = params.get("orden") ?? "valor";
  const filtro: FiltroMunicipios = {
    departamento: params.get("departamento") ?? undefined,
    zona: params.get("zona") === "1",
    conContratos: params.get("conContratos") === "1",
    orden: ORDERS.has(orden) ? (orden as FiltroMunicipios["orden"]) : "valor",
  };
  const list = municipios(filtro);
  return Response.json({ total: list.length, municipios: list }, { headers: { "cache-control": "public, max-age=300" } });
}
