// La base de precios de referencia, leída de ClickHouse (tablas precios_referencia y precios_observaciones).
// Las credenciales viven en el servidor: CLICKHOUSE_URL, CLICKHOUSE_USER, CLICKHOUSE_PASSWORD y, opcional,
// CLICKHOUSE_DATABASE.
//
// GET /api/precios
//   → { estado: "ok", origen: "ClickHouse", filas, ms, data: PrecioRef[] }   (la misma forma que la copia local)
// GET /api/precios?producto=Kit%20de%20aseo&depto=Chocó&precio=52000
//   → { estado: "ok", semaforo: "verde" | "amarillo" | "rojo" | null, ref: { producto, depto, mediana, techo }, ms }
//     El semáforo lo calcula ClickHouse con la misma regla del motor (src/lib/motor/precios.ts).

import { clickhouse } from "@/lib/clickhouse";
import { TOLERANCIA_VERDE, type PrecioRef } from "@/lib/motor/precios";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SQL_REFERENCIAS = `
SELECT producto, unidad_normalizada AS unidad, departamento AS depto,
       toFloat64(roundBankers(mediana_cop_2026)) AS mediana, toFloat64(roundBankers(techo_cop_2026)) AS techo,
       es_real, n_obs, fecha_obs_mas_reciente AS fecha, metodo, fuentes
FROM precios_referencia FINAL
ORDER BY producto, departamento != 'Nacional', departamento`;

const SQL_OBSERVACIONES = `SELECT obs_id, fuente_entidad, fuente_url FROM precios_observaciones`;

const SQL_SEMAFORO = `
SELECT producto, departamento AS depto,
       toFloat64(roundBankers(mediana_cop_2026)) AS mediana,
       if(departamento = 'Nacional' AND lowerUTF8({depto:String}) != 'nacional',
          greatest(toFloat64(roundBankers(techo_cop_2026)), floor(mediana * 1.3 + 0.5)),
          toFloat64(roundBankers(techo_cop_2026))) AS techo,
       multiIf({precio:Float64} > techo, 'rojo', {precio:Float64} / mediana - 1 > {tolerancia:Float64}, 'amarillo', 'verde') AS semaforo
FROM precios_referencia FINAL
WHERE lowerUTF8(producto) = lowerUTF8({producto:String}) AND departamento IN ({depto:String}, 'Nacional')
ORDER BY departamento = 'Nacional'
LIMIT 1`;

interface FilaReferencia {
  producto: string;
  unidad: string;
  depto: string;
  mediana: number;
  techo: number;
  es_real: boolean | number | string;
  n_obs: number | string;
  fecha: string;
  metodo: string;
  fuentes: string;
}

interface FilaObservacion {
  obs_id: string;
  fuente_entidad: string;
  fuente_url: string;
}

interface FilaSemaforo {
  producto: string;
  depto: string;
  mediana: number;
  techo: number;
  semaforo: "verde" | "amarillo" | "rojo";
}

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

async function consultar<T>(query: string, params: Record<string, unknown> = {}): Promise<{ rows: T[]; ms: number }> {
  const started = performance.now();
  const result = await clickhouse().query({ query, query_params: params, format: "JSONEachRow", abort_signal: AbortSignal.timeout(50_000) });
  return { rows: await result.json<T>(), ms: Math.round((performance.now() - started) * 10) / 10 };
}

// Redondeo al peso con empate al par, como roundBankers en ClickHouse: 1552,50 → 1552.
function alPeso(value: number): number {
  const floor = Math.floor(value);
  const rest = value - floor;
  if (rest > 0.5 + 1e-9) return floor + 1;
  if (rest < 0.5 - 1e-9) return floor;
  return floor % 2 ? floor + 1 : floor;
}

const esReal = (value: FilaReferencia["es_real"]) => value === true || value === 1 || value === "true";

/** La misma forma que la copia local: la fuente es la entidad de cada observación, o el método si la fila se estimó. */
function aFilas(referencias: FilaReferencia[], observaciones: FilaObservacion[]): PrecioRef[] {
  const byId = new Map(observaciones.map((item) => [item.obs_id, item]));
  return referencias.map((row) => {
    const obs = String(row.fuentes || "")
      .split(";")
      .map((id) => byId.get(id.trim()))
      .filter((item): item is FilaObservacion => Boolean(item));
    const entidades = [...new Set(obs.map((item) => item.fuente_entidad).filter(Boolean))].join("; ");
    const real = esReal(row.es_real);
    return {
      producto: row.producto,
      unidad: row.unidad,
      depto: row.depto,
      precio: alPeso(Number(row.mediana)),
      techo: alPeso(Number(row.techo)),
      real,
      n: Number(row.n_obs) || 0,
      fecha: row.fecha || "",
      fuente: (real ? entidades || row.metodo : row.metodo || entidades).slice(0, 160),
      url: obs.find((item) => item.fuente_url)?.fuente_url ?? "",
    };
  });
}

function fallo(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const code = Number(message.match(/Code: (\d+)/)?.[1] ?? 0);
  if (error instanceof Error && error.name === "TimeoutError") {
    return json(504, { estado: "error", codigo: "tiempo", mensaje: "ClickHouse no respondió en 50 s: puede estar despertando, reintenta en un momento" });
  }
  if (code === 516 || /authentication|403|401/i.test(message)) return json(502, { estado: "error", codigo: "credenciales", mensaje: "ClickHouse rechazó el usuario o la contraseña" });
  if (code === 497) return json(502, { estado: "error", codigo: "permisos", mensaje: "El usuario de ClickHouse no tiene SELECT sobre las tablas de precios" });
  if (code === 60 || code === 81) return json(502, { estado: "error", codigo: "sin_tablas", mensaje: "Faltan las tablas de precios en ClickHouse" });
  console.error(error);
  return json(502, { estado: "error", codigo: "error_clickhouse", mensaje: "No se pudo leer la base de precios en ClickHouse" });
}

export async function GET(request: Request) {
  if (!process.env.CLICKHOUSE_URL || !process.env.CLICKHOUSE_USER || !process.env.CLICKHOUSE_PASSWORD) {
    return json(503, { estado: "error", codigo: "sin_clave", mensaje: "Faltan CLICKHOUSE_URL, CLICKHOUSE_USER o CLICKHOUSE_PASSWORD" });
  }
  const params = new URL(request.url).searchParams;
  try {
    const producto = params.get("producto");
    if (producto !== null) {
      const name = producto.trim().slice(0, 120);
      const depto = (params.get("depto") ?? "Nacional").trim().slice(0, 60);
      const precio = Number(params.get("precio"));
      if (!name || !(precio > 0) || precio > 1e12) {
        return json(400, { estado: "error", codigo: "parametros", mensaje: "Indica producto, depto y un precio mayor que cero" });
      }
      const { rows, ms } = await consultar<FilaSemaforo>(SQL_SEMAFORO, { producto: name, depto, precio, tolerancia: TOLERANCIA_VERDE });
      const row = rows[0];
      return json(
        200,
        row
          ? { estado: "ok", origen: "ClickHouse", semaforo: row.semaforo, ref: { producto: row.producto, depto: row.depto, mediana: Number(row.mediana), techo: Number(row.techo) }, precio, ms }
          : { estado: "ok", origen: "ClickHouse", semaforo: null, mensaje: "Sin precio de referencia en ClickHouse para ese producto", precio, ms },
      );
    }
    const [referencias, observaciones] = await Promise.all([consultar<FilaReferencia>(SQL_REFERENCIAS), consultar<FilaObservacion>(SQL_OBSERVACIONES)]);
    const data = aFilas(referencias.rows, observaciones.rows);
    return json(200, { estado: "ok", origen: "ClickHouse", filas: data.length, observaciones: observaciones.rows.length, ms: Math.round((referencias.ms + observaciones.ms) * 10) / 10, data });
  } catch (error) {
    return fallo(error);
  }
}
