// Datos de la página de Recibidos: lo asignado y lo girado por municipio y rubro.
// Montos en millones de pesos y de ejemplo. Cada municipio suma lo de sus rubros.

import {
  KEYS,
  ROWS,
  findProvider,
  phaseOf,
  type KeyId,
  type KeyStatus,
  type RubroId,
  type Row,
} from "./llaves";

export type MunicipalityId = "tado" | "istmina" | "palmar" | "novita";

export interface RubroSpend {
  rubro: RubroId;
  assigned: number;
  paid: number;
}

export interface Municipality {
  id: MunicipalityId;
  name: string;
  rubros: RubroSpend[];
}

export const MUNICIPALITIES: Municipality[] = [
  {
    id: "tado",
    name: "Tadó",
    rubros: [
      { rubro: "agua", assigned: 620, paid: 410 },
      { rubro: "albergue", assigned: 480, paid: 300 },
      { rubro: "alimentacion", assigned: 400, paid: 270 },
      { rubro: "salud", assigned: 220, paid: 110 },
      { rubro: "aseo", assigned: 120, paid: 60 },
    ],
  },
  {
    id: "istmina",
    name: "Istmina",
    rubros: [
      { rubro: "alimentacion", assigned: 900, paid: 620 },
      { rubro: "agua", assigned: 520, paid: 340 },
      { rubro: "aseo", assigned: 380, paid: 150 },
      { rubro: "albergue", assigned: 360, paid: 200 },
      { rubro: "salud", assigned: 200, paid: 110 },
    ],
  },
  {
    id: "palmar",
    name: "San José del Palmar",
    rubros: [
      { rubro: "albergue", assigned: 460, paid: 180 },
      { rubro: "agua", assigned: 280, paid: 160 },
      { rubro: "alimentacion", assigned: 220, paid: 130 },
      { rubro: "salud", assigned: 100, paid: 50 },
      { rubro: "aseo", assigned: 60, paid: 20 },
    ],
  },
  {
    id: "novita",
    name: "Nóvita",
    rubros: [
      { rubro: "salud", assigned: 300, paid: 170 },
      { rubro: "agua", assigned: 240, paid: 170 },
      { rubro: "alimentacion", assigned: 220, paid: 160 },
      { rubro: "albergue", assigned: 130, paid: 70 },
      { rubro: "aseo", assigned: 70, paid: 40 },
    ],
  },
];

export const rowsOf = (municipality: Municipality): Row[] =>
  ROWS.filter((row) => row.assignment.municipality === municipality.name);

/** Lo que se ve en la página: lo de ejemplo más lo que se giró en esta demo. */
export function spendOf(municipality: Municipality, live: (row: Row) => Record<KeyId, KeyStatus>) {
  const extra = new Map<RubroId, number>();
  for (const row of rowsOf(municipality)) {
    const before = phaseOf(row.delivery.keys);
    const now = phaseOf(live(row));
    if (before !== "pagada" && now === "pagada") {
      const rubro = row.assignment.rubro;
      extra.set(rubro, (extra.get(rubro) ?? 0) + row.delivery.amount);
    }
  }
  const rubros = municipality.rubros.map((item) => ({ ...item, paid: item.paid + (extra.get(item.rubro) ?? 0) }));
  const assigned = rubros.reduce((sum, item) => sum + item.assigned, 0);
  const paid = rubros.reduce((sum, item) => sum + item.paid, 0);
  return { rubros, assigned, paid };
}

/* ---------- Constancia de recibido ---------- */

export const findByCode = (code: string) => ROWS.find((row) => row.delivery.code === code);

export const juntaOf = (row: Row) => `Junta de acción comunal de ${row.assignment.municipality}`;

export const providerName = (row: Row) => findProvider(row.assignment.provider)?.name ?? "el proveedor";

/** Lo que dice la fila de cada entrega, en palabras de todos los días. */
const REASONS: Record<string, string> = {
  "agua-tado-4": "cobra 38 % más que la mediana",
  "carpas-palmar-1": "el proveedor se creó después del terremoto",
  "aseo-istmina-1": "la junta reportó 180 de 300 kits",
};

const WAITING: Record<KeyId, string> = {
  cupo: "Espera la firma de la asignación",
  datos: "Espera la factura del proveedor",
  recibido: "Espera el recibido de la junta",
};

export type StatusTone = "ok" | "warn" | "alert";

export function statusOf(row: Row, keys: Record<KeyId, KeyStatus>): { tone: StatusTone; text: string } {
  const phase = phaseOf(keys);
  if (phase === "pagada") return { tone: "ok", text: "Pagada" };
  if (phase === "persona") {
    const stopped = KEYS.find((key) => keys[key.id].state === "frenada");
    const custom = stopped && row.delivery.keys[stopped.id].state === "frenada" ? REASONS[row.delivery.id] : undefined;
    const check = stopped ? keys[stopped.id].checks.find((item) => item.state === "frenada")?.text : undefined;
    const reason = custom ?? (check ? check.charAt(0).toLowerCase() + check.slice(1) : "hay una alerta");
    return { tone: "alert", text: `Lo decide una persona: ${reason}` };
  }
  const waiting = KEYS.find((key) => keys[key.id].state === "espera");
  return { tone: "warn", text: waiting ? WAITING[waiting.id] : "En espera" };
}
