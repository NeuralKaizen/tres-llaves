// La consulta en vivo de un proveedor: llama a /api/croma (la llave queda en el servidor) por cada fuente y va
// avisando cómo va cada una. Una empresa sin caché tarda entre uno y dos minutos.

import { repDesdeRues, repDesdeSecop, type FuenteId, type Representante, type Respuesta, type Respuestas } from "./perfil";

export type Avance = Partial<Record<FuenteId, "consultando" | "lista" | "error" | "no_aplica">>;

export interface Consulta {
  respuestas: Respuestas;
  repUsado: Representante | null;
  /** Falso si Croma no está configurado aquí o el servidor no respondió: no hay nada que leer. */
  disponible: boolean;
  ms: number;
}

const espera = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function pedir(query: Record<string, string>): Promise<Respuesta> {
  try {
    const response = await fetch(`/api/croma?${new URLSearchParams(query)}`);
    const body = (await response.json().catch(() => null)) as Respuesta | null;
    return body?.estado ? body : { estado: "error", codigo: "sin_api", mensaje: "El servidor no respondió" };
  } catch {
    return { estado: "error", codigo: "sin_api", mensaje: "Sin conexión con el servidor" };
  }
}

/** Una fuente: si no termina a tiempo, Croma devuelve un trabajo y se le pregunta cada tres segundos. */
export async function fuente(id: string, doc: string, tipo?: string): Promise<Respuesta> {
  let respuesta = await pedir({ fuente: id, doc, ...(tipo ? { tipo } : {}) });
  for (let i = 0; respuesta.estado === "pendiente" && respuesta.job && i < 25; i++) {
    await espera(3000);
    respuesta = await pedir({ job: respuesta.job });
  }
  return respuesta.estado === "pendiente" ? { estado: "error", mensaje: "la consulta sigue en proceso" } : respuesta;
}

/**
 * Consulta RUES, SECOP, Procuraduría y Contaduría con el NIT, y Procuraduría y Contraloría con el representante
 * legal. Esas dos arrancan con el primer representante que llegue: SECOP responde en un segundo y RUES puede
 * tardar cuarenta. Si RUES trae otro con cédula, se consulta también y manda RUES.
 */
export async function consultarProveedor(nit: string, onAvance: (avance: Avance) => void): Promise<Consulta> {
  const t0 = Date.now();
  const respuestas: Respuestas = {};
  const avance: Avance = { rues: "consultando", secop: "consultando", procuraduria: "consultando", contaduria: "consultando" };
  const pintar = () => onAvance({ ...avance });
  const fin = (id: FuenteId) => (respuesta: Respuesta) => {
    respuestas[id] = respuesta;
    avance[id] = respuesta.estado === "ok" ? "lista" : respuesta.estado === "no_aplica" ? "no_aplica" : "error";
    pintar();
    return respuesta;
  };
  pintar();

  let rep: Representante | null = null;
  const delRepresentante: Promise<unknown>[] = [];
  const lanzar = (nuevo: Representante | null) => {
    if (!nuevo || rep?.doc === nuevo.doc) return;
    rep = nuevo;
    delete respuestas.contraloria;
    delete respuestas.procuraduriaRep;
    avance.contraloria = "consultando";
    avance.procuraduriaRep = "consultando";
    pintar();
    const vigente = (id: FuenteId) => (respuesta: Respuesta) => (rep?.doc === nuevo.doc ? fin(id)(respuesta) : respuesta);
    delRepresentante.push(fuente("contraloria", nuevo.doc, nuevo.tipo).then(vigente("contraloria")), fuente("procuraduria", nuevo.doc, nuevo.tipo).then(vigente("procuraduriaRep")));
  };

  await Promise.all([
    fuente("secop", nit)
      .then(fin("secop"))
      .then((respuesta) => {
        if (respuesta.estado === "ok") lanzar(repDesdeSecop(respuesta.data, nit));
      }),
    fuente("rues", nit)
      .then(fin("rues"))
      .then((respuesta) => {
        if (respuesta.estado === "ok") lanzar(repDesdeRues(respuesta.data).rep);
      }),
    fuente("procuraduria", nit, "NIT").then(fin("procuraduria")),
    fuente("contaduria", nit, "NIT").then(fin("contaduria")),
  ]);
  if (!rep) {
    fin("contraloria")({ estado: "no_aplica" });
    fin("procuraduriaRep")({ estado: "no_aplica" });
  }
  await Promise.all(delRepresentante);

  const errores = Object.values(respuestas).filter((respuesta) => respuesta.estado === "error");
  const propias = Object.values(respuestas).filter((respuesta) => respuesta.estado !== "no_aplica");
  const disponible = !(errores.length > 0 && errores.length === propias.length && errores.every((respuesta) => respuesta.codigo === "sin_clave" || respuesta.codigo === "sin_api"));
  return { respuestas, repUsado: rep, disponible, ms: Date.now() - t0 };
}
