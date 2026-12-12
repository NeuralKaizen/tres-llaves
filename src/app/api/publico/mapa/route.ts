import { municipios } from "@/lib/publico";

export const dynamic = "force-dynamic";

// GeoJSON de puntos, listo para MapLibre, Leaflet o Mapbox: un punto por municipio con lo que hace
// falta para el color, el tamaño y la ventana. ?todos=1 incluye los municipios sin contratos.
export function GET(request: Request) {
  const all = new URL(request.url).searchParams.get("todos") === "1";
  const features = municipios({ zona: false, conContratos: !all }).map((item) => ({
    type: "Feature" as const,
    geometry: { type: "Point" as const, coordinates: [item.lng, item.lat] },
    properties: {
      codigo: item.codigo,
      nombre: item.nombre,
      departamento: item.departamento,
      contratos: item.contratos,
      valor: item.valor,
      valorPorHabitante: item.valorPorHabitante,
      directos: item.directos.contratos,
      poblacion: item.poblacion,
      ipm: item.ipm,
      enZona: item.enZona,
      masAfectado: item.masAfectado,
      epicentro: item.epicentro,
      proveedorPrincipal: item.proveedorPrincipal?.nombre ?? null,
    },
  }));
  return Response.json(
    { type: "FeatureCollection", features },
    { headers: { "content-type": "application/geo+json", "cache-control": "public, max-age=300" } },
  );
}
