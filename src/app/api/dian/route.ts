import { dianDocument } from "@/lib/croma";
import { normalizeDian, type DianAnswer } from "@/lib/giros/dian";

export const dynamic = "force-dynamic";

// Consulta la factura en la DIAN a través de Croma justo antes de girar.
// Sin CROMA_API_KEY responde "simulado" y la demo sigue como antes.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { cufe?: unknown; nit?: unknown } | null;
  const cufe = typeof body?.cufe === "string" ? body.cufe.trim() : "";
  const nit = typeof body?.nit === "string" ? body.nit.split("-")[0].replace(/\D/g, "") : "";

  if (!/^[A-Za-z0-9-]{30,100}$/.test(cufe) || !/^\d{4,15}$/.test(nit)) {
    return Response.json({ error: "Hace falta un CUFE y un NIT válidos." }, { status: 400 });
  }

  if (!process.env.CROMA_API_KEY) return Response.json({ source: "simulado" } satisfies DianAnswer);

  try {
    return Response.json(normalizeDian(await dianDocument(cufe, nit)));
  } catch (error) {
    console.error(error);
    return Response.json({ source: "caido", error: "Croma o la DIAN no respondieron." } satisfies DianAnswer, { status: 502 });
  }
}
