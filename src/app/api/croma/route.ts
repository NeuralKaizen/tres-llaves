// Paso a la API de Croma para la inscripción de proveedores. Solo deja pasar las cinco consultas que usa la
// inscripción, con documentos numéricos. La llave (CROMA_API_KEY) vive en el servidor y nunca llega al navegador.
//
// GET /api/croma?fuente=rues&doc=900654922[&tipo=NIT] → { estado: "ok", data } | { estado: "pendiente", job } | { estado: "error", ... }
// GET /api/croma?job=run_abc123                        → lo mismo, para una consulta que no terminó a tiempo

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BASE = "https://api.croma.run";

interface Fuente {
  ruta: string;
  tipos: string[] | null;
  cuerpo: (query: { doc: string; tipo: string | null }) => Record<string, unknown>;
}

const FUENTES: Record<string, Fuente> = {
  rues: { ruta: "/co/rues/entity-by-nit/v1", tipos: null, cuerpo: (q) => ({ document_number: q.doc }) },
  secop: { ruta: "/co/secop/profile/v1", tipos: null, cuerpo: (q) => ({ document: q.doc, per_section: 3 }) },
  procuraduria: { ruta: "/co/procuraduria/disciplinary-records/v1", tipos: ["NIT", "CC", "CE"], cuerpo: (q) => ({ document_type: q.tipo, document_number: q.doc }) },
  contaduria: { ruta: "/co/contaduria/state-delinquent-debtors/v1", tipos: ["NIT", "CC", "CE"], cuerpo: (q) => ({ document_type: q.tipo, document_number: q.doc }) },
  contraloria: { ruta: "/co/contraloria/fiscal-records/v1", tipos: ["CC", "CE"], cuerpo: (q) => ({ document_type: q.tipo, document_number: q.doc }) },
};

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

interface Sobre {
  data?: unknown;
  job?: { id: string; status: string };
  error?: { code?: string; message?: string };
}

async function leer(response: Response): Promise<Response> {
  const creditos = response.headers.get("x-ratelimit-remaining");
  const cache = response.headers.get("x-cache") === "HIT";
  let body: Sobre | null = null;
  try {
    body = (await response.json()) as Sobre;
  } catch {
    // cuerpo vacío o que no es JSON
  }
  if (response.status === 200 && body?.job) {
    // GET /jobs/:id siempre responde 200 con el sobre del trabajo
    const status = body.job.status;
    if (status === "completed") return json(200, { estado: "ok", data: body.data, cache, creditos });
    if (status === "queued" || status === "running") return json(202, { estado: "pendiente", job: body.job.id });
    return json(502, { estado: "error", codigo: body.error?.code ?? status, mensaje: body.error?.message ?? "La consulta no terminó" });
  }
  if (response.status === 200) return json(200, { estado: "ok", data: body?.data, cache, creditos });
  if (response.status === 202 && body?.job) return json(202, { estado: "pendiente", job: body.job.id });
  return json(response.status === 402 || response.status === 429 ? response.status : 502, {
    estado: "error",
    http: response.status,
    codigo: body?.error?.code ?? "error_croma",
    mensaje: body?.error?.message ?? "Croma no respondió",
  });
}

export async function GET(request: Request) {
  const key = process.env.CROMA_API_KEY;
  if (!key) return json(503, { estado: "error", codigo: "sin_clave", mensaje: "Falta CROMA_API_KEY en el servidor" });
  const params = new URL(request.url).searchParams;
  const headers = { authorization: `Bearer ${key}`, "content-type": "application/json", "user-agent": "tres-llaves/1.0" };
  try {
    const job = params.get("job");
    if (job) {
      if (!/^[A-Za-z0-9_-]{4,80}$/.test(job)) return json(400, { estado: "error", codigo: "job_invalido", mensaje: "Id de consulta inválido" });
      return leer(await fetch(`${BASE}/jobs/${job}`, { headers }));
    }
    const fuente = FUENTES[params.get("fuente") ?? ""];
    if (!fuente) return json(400, { estado: "error", codigo: "fuente_invalida", mensaje: "Fuente no permitida" });
    const doc = (params.get("doc") ?? "").replace(/\D/g, "");
    if (!/^\d{4,15}$/.test(doc)) return json(400, { estado: "error", codigo: "doc_invalido", mensaje: "Documento inválido" });
    const tipo = fuente.tipos ? (params.get("tipo") ?? fuente.tipos[0]).toUpperCase() : null;
    if (fuente.tipos && (!tipo || !fuente.tipos.includes(tipo))) {
      return json(400, { estado: "error", codigo: "tipo_invalido", mensaje: "Tipo de documento no permitido para esta fuente" });
    }
    return leer(await fetch(`${BASE}${fuente.ruta}`, { method: "POST", headers: { ...headers, prefer: "wait=45" }, body: JSON.stringify(fuente.cuerpo({ doc, tipo })) }));
  } catch {
    return json(502, { estado: "error", codigo: "red", mensaje: "No se pudo llegar a Croma" });
  }
}
