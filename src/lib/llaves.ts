// El núcleo de Tres Llaves: las tres llaves, el cupo dinámico y la regla del tiempo.
// No trae datos: los datos de cada emergencia están en src/lib/datos. Montos en millones de pesos.

export type KeyId = "cupo" | "datos" | "recibido";
export type KeyState = "girada" | "espera" | "frenada";
export type RubroId = "agua" | "albergue" | "salud" | "alimentacion" | "aseo";

export interface KeyInfo {
  id: KeyId;
  name: string;
  /** Qué tiene que pasar para que gire. */
  what: string;
  /** Quién la gira. */
  who: string;
}

export const KEYS: KeyInfo[] = [
  { id: "cupo", name: "Cupo", what: "Hay cupo en el rubro y quien compra aprobó la asignación", who: "Quien compra" },
  { id: "datos", name: "Datos", what: "El proveedor está validado y la factura es única y con precio justo", who: "La plataforma" },
  { id: "recibido", name: "Recibido", what: "Quien recibió confirma lo que llegó", who: "La comunidad" },
];

export const RUBRO_IDS: RubroId[] = ["agua", "albergue", "salud", "alimentacion", "aseo"];

export const RUBRO_NAMES: Record<RubroId, string> = {
  agua: "Agua potable",
  albergue: "Albergue",
  salud: "Salud",
  alimentacion: "Alimentación",
  aseo: "Aseo",
};

export const rubroName = (id: RubroId) => RUBRO_NAMES[id];

/* ---------- Revisiones ---------- */

export interface Check {
  text: string;
  source?: string;
  state: KeyState;
}

export interface KeyStatus {
  state: KeyState;
  checks: Check[];
}

/* ---------- Cupo dinámico ---------- */

export interface RubroLoad {
  id: RubroId;
  assigned: number;
}

/**
 * El tope de cada rubro es su porcentaje del total comprometido, pero nunca baja de lo que ya está
 * asignado: si al repartir un rubro queda por debajo, se fija en lo asignado y el resto se reparte entre
 * los demás según su porcentaje.
 */
export function topes(total: number, pcts: Record<RubroId, number>, rubros: RubroLoad[]): Record<RubroId, number> {
  const fixed = new Map<RubroId, number>();
  for (;;) {
    const free = rubros.filter((rubro) => !fixed.has(rubro.id));
    const left = total - [...fixed.values()].reduce((sum, value) => sum + value, 0);
    const weight = free.reduce((sum, rubro) => sum + pcts[rubro.id], 0);
    const under = free.filter((rubro) => weight > 0 && (left * pcts[rubro.id]) / weight < rubro.assigned);
    for (const rubro of under) fixed.set(rubro.id, rubro.assigned);
    if (under.length === 0 || under.length === free.length) {
      return Object.fromEntries(
        rubros.map((rubro) => [rubro.id, fixed.get(rubro.id) ?? (weight > 0 ? (left * pcts[rubro.id]) / weight : 0)]),
      ) as Record<RubroId, number>;
    }
  }
}

/** Un rubro sin al menos un millón libre ya no admite asignaciones. */
export const isBlocked = (tope: number, assigned: number) => tope - assigned < 1;

/* ---------- Proveedores y la regla del tiempo ---------- */

export type ProviderStatus = "validado" | "revision" | "rechazado";

export interface Provider {
  nit: string;
  name: string;
  /** Qué vende, en palabras. */
  sells: string;
  rubros: RubroId[];
  founded: string;
  /** Cuándo se inscribió en la plataforma. */
  registered: string;
  status: ProviderStatus;
  checks: Check[];
  /** De dónde salieron sus revisiones: fuentes oficiales consultadas con Croma, o simuladas. */
  fuente?: "croma" | "simulado";
  /** Solo si se consultó en fuentes oficiales: el monto máximo que su trayectoria permite, en millones, y por qué. */
  trayectoria?: { cap: number; razon: string };
}

export const BANDS = [
  { to: 30, cap: 4000, label: "Primeros 30 días" },
  { to: 90, cap: 1500, label: "Del día 31 al 90" },
  { to: Number.POSITIVE_INFINITY, cap: 500, label: "Después del día 90" },
];

export const NEW_COMPANY_CAP = 100;

const dayMs = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00Z`).getTime();

/** Días entre dos fechas ISO. */
export const daysBetween = (from: string, to: string) => Math.round((dayMs(to) - dayMs(from)) / 86_400_000);

/** Suma días a una fecha ISO. */
export const addDays = (day: string, days: number) => new Date(dayMs(day) + days * 86_400_000).toISOString().slice(0, 10);

type ProviderCap = Pick<Provider, "registered" | "founded" | "status"> & Pick<Partial<Provider>, "trayectoria">;

/**
 * El monto máximo que un proveedor puede recibir en una emergencia: el menor entre la regla del tiempo y, si se
 * consultó en fuentes oficiales, lo que su trayectoria con el Estado permite.
 */
export function capFor(provider: ProviderCap, start: string): { cap: number; rule: string } {
  const tiempo = capDelTiempo(provider, start);
  const trayectoria = provider.trayectoria;
  if (!trayectoria || provider.status === "rechazado" || trayectoria.cap >= tiempo.cap) return tiempo;
  return { cap: trayectoria.cap, rule: `${trayectoria.razon}: tope de ${money(trayectoria.cap)}` };
}

/**
 * La regla del tiempo. Quien ya estaba inscrito antes de la emergencia arranca con el tope completo; quien se
 * inscribe tarde queda con uno menor; una empresa creada después del desastre tiene un tope mínimo y la revisa
 * una persona.
 */
export function capDelTiempo(provider: ProviderCap, start: string): { cap: number; rule: string } {
  if (provider.status === "rechazado") return { cap: 0, rule: "No pasó la validación: no puede recibir plata de la emergencia" };
  if (dayMs(provider.founded) >= dayMs(start)) {
    return { cap: NEW_COMPANY_CAP, rule: `La empresa se creó después del desastre: tope de $${NEW_COMPANY_CAP} M y la revisa una persona` };
  }
  const days = daysBetween(start, provider.registered);
  const cap = (BANDS.find((band) => days <= band.to) ?? BANDS[BANDS.length - 1]).cap;
  const amount = `$${cap.toLocaleString("es-CO")} M`;
  if (days <= 0) return { cap, rule: `Ya estaba inscrita antes de la emergencia: tope completo de ${amount}` };
  return { cap, rule: `Se inscribió el día ${days} de la emergencia: tope de ${amount}` };
}

/* ---------- En qué va un pago ---------- */

/** pagada: giraron las tres. frenada: una regla la frenó y lo decide una persona. espera: falta algo. */
export type Phase = "pagada" | "frenada" | "espera";

export function phaseOf(keys: Record<KeyId, KeyStatus>): Phase {
  const states = KEYS.map((key) => keys[key.id].state);
  if (states.every((state) => state === "girada")) return "pagada";
  if (states.includes("frenada")) return "frenada";
  return "espera";
}

/* ---------- Formatos ---------- */

/** $1.250 M, $86,4 M */
export function money(millions: number): string {
  return `$${millions.toLocaleString("es-CO", { maximumFractionDigits: Math.abs(millions) < 100 ? 1 : 0 })} M`;
}

/** $14,3 mil millones, para textos corridos. */
export function moneyLong(millions: number): string {
  if (Math.abs(millions) >= 1000) return `$${(millions / 1000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} mil millones`;
  return `$${millions.toLocaleString("es-CO", { maximumFractionDigits: 1 })} millones`;
}

const wholePesos = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

/** Precio en pesos, sin abreviar: $27.600. */
export const pesos = (value: number) => `$${wholePesos.format(value)}`;

/** 12.000 */
export const number = (value: number) => wholePesos.format(value);

const asDate = (day: string) => new Date(`${day.slice(0, 10)}T12:00:00Z`);
const longFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "UTC" });
const tinyFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });

/** 10 de agosto de 2026 */
export const dateLong = (day: string) => longFmt.format(asDate(day));
/** 10 de agosto */
export const dateShort = (day: string) => shortFmt.format(asDate(day));
/** 10 ago */
export const dateTiny = (day: string) => tinyFmt.format(asDate(day)).replace(".", "");

/** Fecha y hora de algo que pasó en la demo. */
export function when(at: string): string {
  return new Date(at).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
