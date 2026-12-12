// El modelo de Tres Llaves y los datos de ejemplo de la demo.
// Montos en millones de pesos. Actores, proveedores y cifras son de ejemplo.

export type KeyId = "cupo" | "datos" | "recibido";
export type KeyState = "girada" | "espera" | "frenada";
export type RubroId = "agua" | "albergue" | "salud" | "alimentacion" | "aseo";

export interface KeyInfo {
  id: KeyId;
  name: string;
  what: string;
  of: string;
}

export const KEYS: KeyInfo[] = [
  { id: "cupo", name: "Cupo", what: "Hay cupo en el rubro y la asignación está aprobada", of: "del cupo" },
  { id: "datos", name: "Datos", what: "Proveedor validado y factura verificada, sin alertas", of: "de los datos" },
  { id: "recibido", name: "Recibido", what: "Quien recibió confirma la entrega", of: "del recibido" },
];

export const EMERGENCY = "Terremoto en Chocó";
export const EMERGENCY_DAY = "2026-08-10";
export const EMERGENCY_DATE = "10 de agosto de 2026";

/* ---------- Actores: cada uno compromete presupuesto con un respaldo ---------- */

export type ActorKind = "Público" | "Cooperación" | "ONG" | "Privado";

export interface Actor {
  id: string;
  name: string;
  kind: ActorKind;
  budget: number;
  backing: string;
}

export const ACTORS: Actor[] = [
  { id: "fondo", name: "Fondo nacional de la emergencia", kind: "Público", budget: 30000, backing: "Resolución de asignación" },
  { id: "gobernacion", name: "Gobernación del Chocó", kind: "Público", budget: 8000, backing: "Decreto de calamidad pública" },
  { id: "cooperacion", name: "Cooperación internacional", kind: "Cooperación", budget: 6000, backing: "Convenio firmado" },
  { id: "ong", name: "Fundación Manos del Pacífico", kind: "ONG", budget: 2500, backing: "Carta de compromiso" },
  { id: "privados", name: "Aportes de empresas", kind: "Privado", budget: 1500, backing: "Certificados de donación" },
];

export const BASE_TOTAL = ACTORS.reduce((sum, actor) => sum + actor.budget, 0);

/* ---------- Rubros: el porcentaje lo define quien coordina ---------- */

export interface Rubro {
  id: RubroId;
  name: string;
  pct: number;
  assigned: number;
  invoiced: number;
  paid: number;
}

export const RUBROS: Rubro[] = [
  { id: "agua", name: "Agua potable", pct: 25, assigned: 8640, invoiced: 6100, paid: 5200 },
  { id: "albergue", name: "Albergue", pct: 24, assigned: 11520, invoiced: 9300, paid: 8100 },
  { id: "salud", name: "Salud", pct: 21, assigned: 6050, invoiced: 3600, paid: 3020 },
  { id: "alimentacion", name: "Alimentación", pct: 20, assigned: 7900, invoiced: 5200, paid: 4350 },
  { id: "aseo", name: "Aseo", pct: 10, assigned: 2300, invoiced: 1500, paid: 1200 },
];

export const ASSIGNED = RUBROS.reduce((sum, rubro) => sum + rubro.assigned, 0);
export const INVOICED = RUBROS.reduce((sum, rubro) => sum + rubro.invoiced, 0);
export const PAID = RUBROS.reduce((sum, rubro) => sum + rubro.paid, 0);

export const PCTS = Object.fromEntries(RUBROS.map((rubro) => [rubro.id, rubro.pct])) as Record<RubroId, number>;

// El tope de cada rubro es su porcentaje del total comprometido, pero nunca baja de lo
// que ya está asignado: si al repartir un rubro queda por debajo, se fija en lo asignado
// y el resto se reparte entre los demás según su porcentaje.
export function topes(
  total: number,
  pcts: Record<RubroId, number> = PCTS,
  rubros: Rubro[] = RUBROS,
): Record<RubroId, number> {
  const fixed = new Map<RubroId, number>();
  for (;;) {
    const free = rubros.filter((rubro) => !fixed.has(rubro.id));
    const left = total - [...fixed.values()].reduce((sum, value) => sum + value, 0);
    const weight = free.reduce((sum, rubro) => sum + pcts[rubro.id], 0);
    const under = free.filter((rubro) => (left * pcts[rubro.id]) / weight < rubro.assigned);
    for (const rubro of under) fixed.set(rubro.id, rubro.assigned);
    if (under.length === 0 || under.length === free.length) {
      return Object.fromEntries(
        rubros.map((rubro) => [rubro.id, fixed.get(rubro.id) ?? (left * pcts[rubro.id]) / weight]),
      ) as Record<RubroId, number>;
    }
  }
}

export const isBlocked = (tope: number, rubro: Rubro) => tope - rubro.assigned < 1;

/* ---------- Proveedores ---------- */

export type ProviderStatus = "validado" | "revision" | "rechazado";

export interface Check {
  text: string;
  source?: string;
  state: KeyState;
}

export interface Provider {
  nit: string;
  name: string;
  sells: string;
  founded: string;
  registered: string;
  status: ProviderStatus;
  cap: number;
  checks: Check[];
}

// Quien se inscribe tarde queda con un monto máximo menor.
export function capFor(registered: string, founded: string): { cap: number; rule: string } {
  const day = (value: string) => new Date(`${value}T12:00:00Z`).getTime();
  const days = Math.round((day(registered) - day(EMERGENCY_DAY)) / 86_400_000);
  if (day(founded) >= day(EMERGENCY_DAY)) {
    return { cap: 100, rule: "La empresa se creó después del terremoto: tope de $100 M y revisión de una persona" };
  }
  if (days <= 30) return { cap: 2000, rule: "Se inscribió en el primer mes de la emergencia: tope de $2.000 M" };
  if (days <= 90) return { cap: 800, rule: `Se inscribió ${days} días después del terremoto: tope de $800 M` };
  return { cap: 300, rule: `Se inscribió ${days} días después del terremoto: tope de $300 M` };
}

const validChecks = (since: string, what: string): Check[] => [
  { text: `Matrícula activa desde ${since}`, source: "RUES (simulado)", state: "girada" },
  { text: "RUT activo, la actividad coincide con lo que vende", source: "DIAN (simulado)", state: "girada" },
  { text: "Beneficiarios finales declarados", source: "Formulario de inscripción", state: "girada" },
  { text: `Ha vendido ${what} al Estado antes`, source: "SECOP", state: "girada" },
  { text: "Sin multas, sanciones ni deudas con el Estado", source: "SECOP, Contraloría y Contaduría", state: "girada" },
];

export const PROVIDERS: Provider[] = [
  {
    nit: "900.000.101-1",
    name: "Distribuidora Río Sipí S.A.S.",
    sells: "Agua potable y kits de agua",
    founded: "2011-03-02",
    registered: "2026-08-14",
    status: "validado",
    cap: 2000,
    checks: validChecks("2011", "agua potable"),
  },
  {
    nit: "900.000.102-2",
    name: "Suministros La Ensenada S.A.S.",
    sells: "Kits de aseo e higiene",
    founded: "2015-06-19",
    registered: "2026-08-20",
    status: "validado",
    cap: 2000,
    checks: validChecks("2015", "kits de aseo"),
  },
  {
    nit: "900.000.103-3",
    name: "Droguería Andágueda S.A.S.",
    sells: "Medicamentos y botiquines",
    founded: "2009-01-12",
    registered: "2026-08-12",
    status: "validado",
    cap: 2000,
    checks: validChecks("2009", "medicamentos"),
  },
  {
    nit: "900.000.104-4",
    name: "Víveres del San Juan S.A.S.",
    sells: "Mercados familiares",
    founded: "2013-10-05",
    registered: "2026-09-02",
    status: "validado",
    cap: 2000,
    checks: validChecks("2013", "alimentos"),
  },
  {
    nit: "901.000.105-5",
    name: "Carpas y Toldos del Pacífico S.A.S.",
    sells: "Carpas familiares",
    founded: "2026-09-03",
    registered: "2026-09-21",
    status: "revision",
    cap: 100,
    checks: [
      { text: "Se matriculó el 3 de septiembre de 2026, 24 días después del terremoto", source: "RUES (simulado)", state: "frenada" },
      { text: "Su actividad registrada es venta de motocicletas", source: "DIAN (simulado)", state: "frenada" },
      { text: "Beneficiarios finales declarados", source: "Formulario de inscripción", state: "girada" },
      { text: "Ningún contrato previo con el Estado", source: "SECOP", state: "frenada" },
      { text: "¿Lo que vende tiene relación con su actividad? 4 % sí", source: "Jev", state: "frenada" },
    ],
  },
  {
    nit: "900.000.106-6",
    name: "Obras y Suministros Atrato S.A.S.",
    sells: "Materiales de construcción",
    founded: "2018-04-22",
    registered: "2026-10-30",
    status: "rechazado",
    cap: 0,
    checks: [
      { text: "Matrícula activa desde 2018", source: "RUES (simulado)", state: "girada" },
      { text: "RUT activo", source: "DIAN (simulado)", state: "girada" },
      { text: "Tiene un fallo de responsabilidad fiscal vigente", source: "Contraloría", state: "frenada" },
    ],
  },
];

/* ---------- Asignaciones y entregas: cada entrega se gira con tres llaves ---------- */

export interface KeyStatus {
  state: KeyState;
  checks: Check[];
}

export interface Delivery {
  id: string;
  n: number;
  qty: number;
  amount: number;
  code?: string;
  keys: Record<KeyId, KeyStatus>;
}

export interface Assignment {
  id: string;
  title: string;
  actor: string;
  municipality: string;
  rubro: RubroId;
  provider: string;
  unit: string;
  unitPrice: number;
  deliveries: Delivery[];
}

const paid = (text: string): Record<KeyId, KeyStatus> => ({
  cupo: { state: "girada", checks: [{ text: "Hay cupo y la asignación está aprobada", state: "girada" }] },
  datos: { state: "girada", checks: [{ text: "Proveedor y factura sin alertas", state: "girada" }] },
  recibido: { state: "girada", checks: [{ text, state: "girada" }] },
});

const cupoOk = (rubro: string, date: string): KeyStatus => ({
  state: "girada",
  checks: [
    { text: `Hay cupo en ${rubro}`, source: "Cupos del fondo", state: "girada" },
    { text: `Asignación aprobada el ${date}`, source: "Firma del ordenador del gasto", state: "girada" },
  ],
});

const notYet: KeyStatus = { state: "espera", checks: [{ text: "La entrega no ha llegado", state: "espera" }] };

export const ASSIGNMENTS: Assignment[] = [
  {
    id: "agua-tado",
    title: "Agua potable para Tadó",
    actor: "fondo",
    municipality: "Tadó",
    rubro: "agua",
    provider: "900.000.101-1",
    unit: "kits de agua",
    unitPrice: 20000,
    deliveries: [
      { id: "agua-tado-1", n: 1, qty: 500, amount: 10, keys: paid("La junta de Tadó confirmó 500 kits") },
      { id: "agua-tado-2", n: 2, qty: 500, amount: 10, keys: paid("La junta de Tadó confirmó 500 kits") },
      {
        id: "agua-tado-3",
        n: 3,
        qty: 500,
        amount: 10,
        code: "4821",
        keys: {
          cupo: cupoOk("agua potable", "2 de diciembre"),
          datos: {
            state: "girada",
            checks: [
              { text: "Proveedor validado", source: "RUES, DIAN y SECOP", state: "girada" },
              { text: "Factura única: su CUFE no se había cobrado", source: "DIAN (simulado)", state: "girada" },
              { text: "$20.000 por kit, en la mediana de 6 proveedores", source: "Facturas y SECOP", state: "girada" },
            ],
          },
          recibido: {
            state: "espera",
            checks: [
              { text: "Se envió el código a la junta de acción comunal de Tadó", source: "SMS y WhatsApp", state: "girada" },
              { text: "Nadie ha confirmado todavía", state: "espera" },
            ],
          },
        },
      },
      {
        id: "agua-tado-4",
        n: 4,
        qty: 500,
        amount: 13.8,
        code: "5937",
        keys: {
          cupo: cupoOk("agua potable", "2 de diciembre"),
          datos: {
            state: "frenada",
            checks: [
              { text: "Proveedor validado", source: "RUES, DIAN y SECOP", state: "girada" },
              { text: "Factura única", source: "DIAN (simulado)", state: "girada" },
              {
                text: "Cobra $27.600 por kit: 38 % más que la mediana y más de lo pactado en la asignación",
                source: "Facturas y SECOP",
                state: "frenada",
              },
            ],
          },
          recibido: notYet,
        },
      },
    ],
  },
  {
    id: "carpas-palmar",
    title: "Carpas para San José del Palmar",
    actor: "gobernacion",
    municipality: "San José del Palmar",
    rubro: "albergue",
    provider: "901.000.105-5",
    unit: "carpas familiares",
    unitPrice: 1720000,
    deliveries: [
      {
        id: "carpas-palmar-1",
        n: 1,
        qty: 50,
        amount: 86,
        code: "6102",
        keys: {
          cupo: cupoOk("albergue", "28 de noviembre"),
          datos: {
            state: "frenada",
            checks: [
              { text: "Proveedor en revisión: se creó después del terremoto", source: "RUES (simulado)", state: "frenada" },
              { text: "Su actividad registrada es venta de motocicletas", source: "DIAN (simulado)", state: "frenada" },
              { text: "La factura supera su tope de $100 M por proveedor nuevo", source: "Reglas de inscripción", state: "girada" },
            ],
          },
          recibido: notYet,
        },
      },
    ],
  },
  {
    id: "aseo-istmina",
    title: "Kits de aseo para Istmina",
    actor: "ong",
    municipality: "Istmina",
    rubro: "aseo",
    provider: "900.000.102-2",
    unit: "kits de aseo",
    unitPrice: 40000,
    deliveries: [
      {
        id: "aseo-istmina-1",
        n: 1,
        qty: 300,
        amount: 12,
        keys: {
          cupo: cupoOk("aseo", "30 de noviembre"),
          datos: {
            state: "girada",
            checks: [
              { text: "Proveedor validado", source: "RUES, DIAN y SECOP", state: "girada" },
              { text: "Factura única, precio en la mediana", source: "DIAN y facturas", state: "girada" },
            ],
          },
          recibido: {
            state: "frenada",
            checks: [
              { text: "«Llegaron 180 kits, faltan 120»", source: "Mensaje de la junta de Istmina", state: "frenada" },
              { text: "¿Reporta una entrega incompleta? 96 % sí", source: "Jev", state: "frenada" },
            ],
          },
        },
      },
    ],
  },
  {
    id: "medicamentos-novita",
    title: "Medicamentos para Nóvita",
    actor: "cooperacion",
    municipality: "Nóvita",
    rubro: "salud",
    provider: "900.000.103-3",
    unit: "botiquines",
    unitPrice: 300000,
    deliveries: [
      {
        id: "medicamentos-novita-1",
        n: 1,
        qty: 150,
        amount: 45,
        keys: {
          cupo: cupoOk("salud", "5 de diciembre"),
          datos: {
            state: "espera",
            checks: [
              { text: "Proveedor validado", source: "RUES, DIAN y SECOP", state: "girada" },
              { text: "La factura electrónica no ha llegado", state: "espera" },
            ],
          },
          recibido: notYet,
        },
      },
    ],
  },
  {
    id: "mercados-istmina",
    title: "Mercados para Istmina",
    actor: "fondo",
    municipality: "Istmina",
    rubro: "alimentacion",
    provider: "900.000.104-4",
    unit: "mercados familiares",
    unitPrice: 155000,
    deliveries: [
      { id: "mercados-istmina-1", n: 1, qty: 200, amount: 31, keys: paid("La junta de Istmina confirmó 200 mercados") },
      { id: "mercados-istmina-2", n: 2, qty: 200, amount: 31, keys: paid("La junta de Istmina confirmó 200 mercados") },
      {
        id: "mercados-istmina-3",
        n: 3,
        qty: 200,
        amount: 31,
        keys: {
          cupo: {
            state: "espera",
            checks: [
              { text: "Hay cupo en alimentación", source: "Cupos del fondo", state: "girada" },
              { text: "Falta la firma del ordenador del gasto", state: "espera" },
            ],
          },
          datos: {
            state: "girada",
            checks: [
              { text: "Proveedor validado", source: "RUES, DIAN y SECOP", state: "girada" },
              { text: "Factura única, precio en la mediana", source: "DIAN y facturas", state: "girada" },
            ],
          },
          recibido: {
            state: "girada",
            checks: [{ text: "La junta de Istmina confirmó 200 mercados", source: "Código por SMS", state: "girada" }],
          },
        },
      },
    ],
  },
];

/* ---------- Bitácora: todo cambio de topes o asignaciones queda registrado ---------- */

export interface LogEntry {
  at: string;
  who: string;
  what: string;
}

export const LOG: LogEntry[] = [
  { at: "2026-12-05T16:12:00", who: "Coordinación", what: "Aprobó la asignación de medicamentos para Nóvita por $90 M (salud)" },
  { at: "2026-11-28T10:40:00", who: "Coordinación", what: "Albergue llegó a su tope de $11.520 M y quedó bloqueado" },
  { at: "2026-10-20T09:05:00", who: "Coordinación", what: "Subió agua potable de 22 % a 25 % y bajó aseo de 13 % a 10 %" },
  { at: "2026-09-15T15:30:00", who: "Cooperación internacional", what: "Comprometió $6.000 M con convenio firmado" },
  { at: "2026-08-22T11:00:00", who: "Gobernación del Chocó", what: "Comprometió $8.000 M con decreto de calamidad pública" },
  { at: "2026-08-11T08:00:00", who: "Coordinación", what: "Abrió el fondo con $30.000 M y definió cinco rubros" },
];

/* ---------- Ayudas ---------- */

export type Phase = "pagada" | "persona" | "espera";

export function phaseOf(keys: Record<KeyId, KeyStatus>): Phase {
  const states = KEYS.map((key) => keys[key.id].state);
  if (states.every((state) => state === "girada")) return "pagada";
  if (states.includes("frenada")) return "persona";
  return "espera";
}

export interface Row {
  assignment: Assignment;
  delivery: Delivery;
}

export const ROWS: Row[] = ASSIGNMENTS.flatMap((assignment) =>
  assignment.deliveries.map((delivery) => ({ assignment, delivery })),
);

export const findRow = (id: string) => ROWS.find((row) => row.delivery.id === id);
export const findProvider = (nit: string) => PROVIDERS.find((provider) => provider.nit === nit);
export const findActor = (id: string) => ACTORS.find((actor) => actor.id === id);
export const rubroName = (id: RubroId) => RUBROS.find((rubro) => rubro.id === id)?.name ?? id;

export function money(millions: number): string {
  return `$${millions.toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
}

export const round10 = (value: number) => Math.round(value / 10) * 10;

export function when(at: string): string {
  return new Date(at).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
