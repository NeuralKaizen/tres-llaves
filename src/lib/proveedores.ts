// Datos y reglas de la página de proveedores: los tres ejemplos de la demo y la validación simulada para
// cualquier otro NIT. RUES, DIAN y la lectura de documentos están simulados en el prototipo.

import { capFor, EMERGENCY_DAY, PROVIDERS, type Check, type Provider, type ProviderStatus, type RubroId } from "./llaves";

export type Sells = RubroId | "otro";

export const SELLS: { id: Sells; label: string; placeholder: string }[] = [
  { id: "agua", label: "Agua potable", placeholder: "Ej.: kits de agua y bidones de 20 L" },
  { id: "albergue", label: "Albergue", placeholder: "Ej.: carpas, colchonetas y cobijas" },
  { id: "salud", label: "Salud", placeholder: "Ej.: medicamentos y botiquines" },
  { id: "alimentacion", label: "Alimentación", placeholder: "Ej.: mercados familiares" },
  { id: "aseo", label: "Aseo", placeholder: "Ej.: kits de aseo e higiene" },
  { id: "otro", label: "Otra cosa", placeholder: "Ej.: transporte o materiales de construcción" },
];

export interface Draft {
  nit: string;
  name: string;
  sells: Sells | null;
  detail: string;
}

export const EMPTY_DRAFT: Draft = { nit: "", name: "", sells: null, detail: "" };

/** Lo que se "lee" de la cámara de comercio y el RUT. */
export interface Reading {
  matricula: string;
  legalRep: string;
  ciiu: string;
  activity: string;
}

export type Tone = "ok" | "warn" | "alert";

export interface Example {
  provider: Provider;
  sells: Sells;
  hint: string;
  tone: Tone;
  reading: Reading;
}

const EXAMPLE_DATA: (Omit<Example, "provider"> & { nit: string })[] = [
  {
    nit: "900.000.101-1",
    sells: "agua",
    hint: "Pasa todas las revisiones",
    tone: "ok",
    reading: {
      matricula: "00-118204",
      legalRep: "Marta Lucía Palacios Moreno",
      ciiu: "1104",
      activity: "Producción de aguas embotelladas",
    },
  },
  {
    nit: "901.000.105-5",
    sells: "albergue",
    hint: "Se creó después del terremoto",
    tone: "warn",
    reading: {
      matricula: "00-301557",
      legalRep: "Jhon Fredy Mosquera Asprilla",
      ciiu: "4541",
      activity: "Comercio de motocicletas y sus partes",
    },
  },
  {
    nit: "900.000.106-6",
    sells: "otro",
    hint: "Tiene un antecedente fiscal",
    tone: "alert",
    reading: {
      matricula: "00-214930",
      legalRep: "Luis Alberto Rentería Cuesta",
      ciiu: "4663",
      activity: "Comercio al por mayor de materiales de construcción",
    },
  },
];

export const EXAMPLES: Example[] = EXAMPLE_DATA.flatMap(({ nit, ...rest }) => {
  const provider = PROVIDERS.find((item) => item.nit === nit);
  return provider ? [{ ...rest, provider }] : [];
});

/* ---------- NIT ---------- */

export const digitsOf = (nit: string) => nit.replace(/\D/g, "");

/** Una empresa tiene NIT de 9 dígitos más el de verificación. */
export const isValidNit = (nit: string) => digitsOf(nit).length === 10;

export function formatNit(nit: string): string {
  const digits = digitsOf(nit);
  if (digits.length !== 10) return nit.trim();
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits[9]}`;
}

export const findExample = (nit: string) =>
  digitsOf(nit).length === 10 ? EXAMPLES.find((example) => digitsOf(example.provider.nit) === digitsOf(nit)) : undefined;

export const draftOf = (example: Example): Draft => ({
  nit: example.provider.nit,
  name: example.provider.name,
  sells: example.sells,
  detail: example.provider.sells,
});

export function sellsText(draft: Draft): string {
  const detail = draft.detail.trim();
  if (detail) return detail;
  return draft.sells && draft.sells !== "otro" ? (SELLS.find((option) => option.id === draft.sells)?.label ?? "") : "";
}

/* ---------- Fechas ---------- */

const noon = (iso: string) => new Date(`${iso}T12:00:00Z`);

export function todayIso(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Días desde el terremoto. */
export const dayOf = (iso: string) => Math.round((noon(iso).getTime() - noon(EMERGENCY_DAY).getTime()) / 86_400_000);

export const longDate = (iso: string) =>
  noon(iso).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "14 ago 2026" */
export function shortDate(iso: string): string {
  const date = noon(iso);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function weekdayDate(iso: string): string {
  const text = noon(iso).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ---------- Estados y topes ---------- */

export const STATUS: Record<ProviderStatus, { label: string; long: string; tone: Tone }> = {
  validado: { label: "Validado", long: "Validado", tone: "ok" },
  revision: { label: "En revisión", long: "En revisión: lo decide una persona", tone: "warn" },
  rechazado: { label: "Rechazado", long: "Rechazado", tone: "alert" },
};

/** Los escalones de `capFor()`, de más a menos generoso. */
export const TIERS = [
  { cap: 2000, short: "en el primer mes" },
  { cap: 800, short: "entre el día 31 y el 90" },
  { cap: 300, short: "después del día 90" },
  { cap: 100, short: "si se creó después del terremoto", note: "y la revisa una persona" },
];

/** Lo primero que frenó la inscripción, si algo la frenó. */
export const reasonOf = (provider: Provider) => provider.checks.find((check) => check.state === "frenada")?.text ?? null;

/** Separa la pregunta de Jev de su probabilidad: "¿…? 4 % sí". */
export function jevOf(check: Check): { question: string; yes: number } | null {
  if (check.source !== "Jev") return null;
  const match = check.text.match(/^(.*\?)\s*(\d+)\s*%\s*sí$/);
  return match ? { question: match[1], yes: Number(match[2]) } : null;
}

/* ---------- Resultado de la inscripción ---------- */

export interface Outcome {
  provider: Provider;
  reading: Reading;
  example: boolean;
  rule: string;
}

const CIIU: Record<Sells, [string, string]> = {
  agua: ["1104", "Producción de aguas embotelladas"],
  albergue: ["1392", "Confección de artículos textiles, como carpas"],
  salud: ["4645", "Comercio al por mayor de productos farmacéuticos"],
  alimentacion: ["4631", "Comercio al por mayor de productos alimenticios"],
  aseo: ["4649", "Comercio al por mayor de artículos para el hogar"],
  otro: ["4690", "Comercio al por mayor no especializado"],
};

// Nombres inventados para la lectura simulada.
const LEGAL_REPS = [
  "Ana Milena Córdoba Rivas",
  "Wilson Palacios Lemos",
  "Yuliana Mosquera Perea",
  "Edwin Murillo Valencia",
  "Leidy Johana Perea Cuesta",
  "Hernán Asprilla Moreno",
];

function ruleOf(provider: Provider): string {
  if (provider.status === "rechazado") {
    const reason = reasonOf(provider);
    return `${reason ?? "No pasó la validación"}: no puede recibir dinero de la emergencia mientras siga así`;
  }
  return capFor(provider.registered, provider.founded).rule;
}

/**
 * Los ejemplos salen tal cual de PROVIDERS. Cualquier otro NIT recibe un resultado simulado que se deriva de sus
 * dígitos: siempre el mismo para el mismo NIT, y siempre pasa.
 */
export function outcomeFor(draft: Draft, today: string): Outcome {
  const example = findExample(draft.nit);
  if (example) {
    const provider = {
      ...example.provider,
      name: draft.name.trim() || example.provider.name,
      sells: sellsText(draft) || example.provider.sells,
    };
    return { provider, reading: example.reading, example: true, rule: ruleOf(provider) };
  }

  const digits = digitsOf(draft.nit);
  const seed = [...digits].reduce((hash, digit) => (hash * 31 + Number(digit)) % 100_003, 7);
  const pad = (value: number) => String(value).padStart(2, "0");
  const year = 2004 + (seed % 17);
  const founded = `${year}-${pad(1 + (seed % 12))}-${pad(1 + (seed % 28))}`;
  const sells = sellsText(draft);
  const [ciiu, activity] = CIIU[draft.sells ?? "otro"];
  const { cap } = capFor(today, founded);

  const provider: Provider = {
    nit: formatNit(draft.nit),
    name: draft.name.trim(),
    sells,
    founded,
    registered: today,
    status: "validado",
    cap,
    checks: [
      { text: `Matrícula activa desde ${year}`, source: "RUES (simulado)", state: "girada" },
      { text: "RUT activo, la actividad coincide con lo que vende", source: "DIAN (simulado)", state: "girada" },
      { text: "Beneficiarios finales declarados", source: "Formulario de inscripción", state: "girada" },
      { text: `Tiene ${2 + (seed % 9)} contratos previos con el Estado`, source: "SECOP (simulado)", state: "girada" },
      { text: "Sin multas ni sanciones", source: "SECOP, SIC y Contraloría (simulado)", state: "girada" },
      { text: "Sin deudas con el Estado", source: "Boletín de deudores de la Contaduría (simulado)", state: "girada" },
      { text: `¿Lo que vende tiene relación con su actividad? ${86 + (seed % 13)} % sí`, source: "Jev", state: "girada" },
    ],
  };

  return {
    provider,
    reading: {
      matricula: `00-${100000 + ((seed * 7919) % 900000)}`,
      legalRep: LEGAL_REPS[seed % LEGAL_REPS.length],
      ciiu,
      activity,
    },
    example: false,
    rule: ruleOf(provider),
  };
}
