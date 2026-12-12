import { contratos, departamentos, municipio } from "@/lib/publico";

// /api/publico/municipios/27660: el municipio, su departamento y todos sus contratos del terremoto.
export async function GET(_request: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const found = municipio(codigo);
  if (!found) return Response.json({ error: `No hay un municipio con código ${codigo}.` }, { status: 404 });
  const departamento = departamentos().find((item) => item.codigo === found.departamentoCodigo) ?? null;
  return Response.json(
    { municipio: found, departamento, ...contratos({ municipio: codigo, orden: "valor", limite: 500 }) },
    { headers: { "cache-control": "public, max-age=300" } },
  );
}
