// La inscripción de un proveedor: lo que llena, sus revisiones y el tope que obtiene.
// Hay dos caminos. Un NIT real se consulta en vivo en RUES, SECOP, Procuraduría, Contaduría y Contraloría con
// Croma (`inscribirReal`, con las reglas de src/lib/motor/perfil.ts). Las empresas inventadas de la demo, y
// cualquier NIT cuando Croma no está disponible, se revisan con datos simulados (`inscribir`): el resultado sale
// de lo que se escribe y de los dígitos del NIT, siempre el mismo para el mismo NIT.

import { HOY, REP_DE_EJEMPLO, type Emergencia } from "@/lib/datos";
import {
  addDays,
  BANDS,
  capDelTiempo,
  capFor,
  daysBetween,
  delMismoDueno,
  dateLong,
  money,
  NEW_COMPANY_CAP,
  RUBRO_IDS,
  type Check,
  type Provider,
  type ProviderStatus,
  type RubroId,
} from "@/lib/llaves";
import { perfilDesdeCroma, type Representante, type Respuestas } from "@/lib/motor/perfil";

/* ---------- Lo que llena la empresa ---------- */

export interface Borrador {
  nit: string;
  name: string;
  /** Qué vende, en sus palabras. */
  sells: string;
  rubros: RubroId[];
  /** Fecha de constitución, AAAA-MM-DD. */
  founded: string;
  /** El representante legal que devolvería el RUES. Solo en las empresas inventadas de la demo. */
  rep?: { nombre: string; doc: string };
}

export const BORRADOR_VACIO: Borrador = { nit: "", name: "", sells: "", rubros: [], founded: "" };

export const digitsOf = (nit: string) => nit.replace(/\D/g, "");

/** Un NIT de empresa: 9 dígitos y el de verificación. */
export const isValidNit = (nit: string) => digitsOf(nit).length === 10;

/** 9000001033 → 900.000.103-3 */
export function formatNit(nit: string): string {
  const digits = digitsOf(nit);
  if (digits.length !== 10) return nit.trim();
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits[9]}`;
}

export const sameNit = (a: string, b: string) => digitsOf(a) === digitsOf(b);

const PESOS_DV = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];

/** El dígito de verificación que la DIAN calcula para un NIT (módulo 11). */
export function dvNit(nit: string): number {
  const digits = [...digitsOf(nit)].reverse();
  const resto = digits.reduce((sum, digit, index) => sum + Number(digit) * PESOS_DV[index], 0) % 11;
  return resto > 1 ? 11 - resto : resto;
}

/**
 * Lo que falta para poder enviar, en palabras. Vacío si está completo. En una consulta en vivo la razón social y
 * la fecha de constitución las trae el RUES, así que pueden quedar vacías; a cambio se exige que el dígito de
 * verificación corresponda, para no gastar una consulta en un NIT mal escrito.
 */
export function faltantes(borrador: Borrador, vivo = false): Partial<Record<keyof Borrador, string>> {
  const out: Partial<Record<keyof Borrador, string>> = {};
  if (!isValidNit(borrador.nit)) out.nit = "Escribe los 9 dígitos del NIT y el de verificación";
  else if (vivo && dvNit(digitsOf(borrador.nit).slice(0, 9)) !== Number(digitsOf(borrador.nit)[9])) out.nit = "El dígito de verificación no corresponde a ese NIT";
  if (!vivo && borrador.name.trim().length < 3) out.name = "Escribe la razón social como aparece en la cámara de comercio";
  if (borrador.sells.trim().length < 3) out.sells = "Cuenta qué vendes, en pocas palabras";
  if (borrador.rubros.length === 0) out.rubros = "Elige al menos un rubro";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(borrador.founded)) {
    if (!vivo) out.founded = "Escribe la fecha de constitución";
  } else if (borrador.founded > HOY) out.founded = "La fecha de constitución no puede ser posterior a hoy";
  return out;
}

/* ---------- Dos ejemplos de un clic para la demo ---------- */

export interface EjemploInscripcion {
  id: "con-anos" | "nueva" | "liquidacion" | "trayectoria";
  label: string;
  hint: string;
  borrador: Borrador;
  /** Una empresa real: se consulta en vivo en las fuentes oficiales. */
  real?: boolean;
}

// Empresas inventadas. La segunda se crea una semana antes de hoy: después de cualquier desastre de la demo.
export const EJEMPLOS_INSCRIPCION: EjemploInscripcion[] = [
  {
    id: "con-anos",
    label: "Una empresa con años",
    hint: "Vende agua desde 2012",
    borrador: {
      nit: "900.214.733-2",
      name: "Hidro Pacífico S.A.S.",
      sells: "Agua potable en bidones y kits de agua",
      rubros: ["agua"],
      founded: "2012-05-17",
    },
  },
  {
    id: "nueva",
    label: "Una creada la semana pasada",
    hint: "Carpas, constituida hace 7 días",
    borrador: {
      nit: "901.812.440-6",
      name: "Soluciones Humanitarias del San Juan S.A.S.",
      sells: "Carpas familiares y colchonetas",
      rubros: ["albergue"],
      founded: addDays(HOY, -7),
      rep: REP_DE_EJEMPLO,
    },
  },
  // Dos NIT reales, que se consultan en vivo. La razón social y la fecha de constitución las trae el RUES.
  {
    id: "liquidacion",
    label: "Una real en liquidación",
    hint: "Consulta en vivo: RUES la reporta en liquidación",
    real: true,
    borrador: { nit: "900.654.922-7", name: "", sells: "Mercados y víveres", rubros: ["alimentacion"], founded: "" },
  },
  {
    id: "trayectoria",
    label: "Una real con trayectoria",
    hint: "Consulta en vivo: una gran superficie con contratos en SECOP",
    real: true,
    borrador: { nit: "890.900.608-9", name: "", sells: "Mercados, kits de aseo y agua potable", rubros: ["alimentacion", "aseo", "agua"], founded: "" },
  },
];

/** Las empresas inventadas de la demo se revisan con datos simulados; cualquier otro NIT, en vivo. */
export const esInventada = (nit: string) => EJEMPLOS_INSCRIPCION.some((ejemplo) => !ejemplo.real && sameNit(ejemplo.borrador.nit, nit));

/* ---------- Revisiones simuladas ---------- */

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Palabras que delatan lo que vende cada rubro. Sirven para simular la actividad del RUT y la revisión de Jev.
const PALABRAS: Record<RubroId, string[]> = {
  agua: ["agua", "bidon", "botell", "potab", "filtro", "tanque"],
  albergue: ["carpa", "toldo", "lona", "colchon", "cobija", "hamaca", "albergue", "frazada"],
  salud: ["botiqu", "medic", "farmac", "drog", "salud", "auxilio", "suero"],
  alimentacion: ["mercado", "viveres", "aliment", "arroz", "comida", "grano", "abarrote", "racion"],
  aseo: ["aseo", "higien", "jabon", "panal", "toalla", "detergente", "limpieza"],
};

/** La actividad que la DIAN tendría registrada para una empresa que vende esto (CIIU simulado). */
const ACTIVIDAD: Record<RubroId | "otro", string> = {
  agua: "Producción y venta de agua embotellada",
  albergue: "Confección de artículos textiles, como carpas",
  salud: "Comercio al por mayor de productos farmacéuticos",
  alimentacion: "Comercio al por mayor de productos alimenticios",
  aseo: "Comercio al por mayor de artículos de aseo",
  otro: "Comercio al por mayor no especializado",
};

/** Los rubros que se reconocen en lo que la empresa dice que vende. */
export function rubrosEn(sells: string): RubroId[] {
  const text = plain(sells);
  return RUBRO_IDS.filter((rubro) => PALABRAS[rubro].some((word) => text.includes(word)));
}

/** Un número estable que sale del NIT: el mismo NIT siempre da el mismo resultado. */
const semilla = (nit: string) => [...digitsOf(nit)].reduce((hash, digit) => (hash * 31 + Number(digit)) % 100_003, 7);

/** Cómo se llama el desastre en una frase: "el terremoto", "la inundación". */
export const desastreDe = (emergencia: Emergencia) => (emergencia.kind === "Sismo" ? "el terremoto" : "la inundación");

/** "de" + el desastre, con la contracción: "del terremoto", "de la inundación". */
export const deDesastre = (desastre: string) => (desastre.startsWith("el ") ? `del ${desastre.slice(3)}` : `de ${desastre}`);

function edad(founded: string, start: string, desastre: string): string {
  const days = daysBetween(founded, start);
  if (days >= 365 * 2) return `${Math.floor(days / 365)} años antes ${deDesastre(desastre)}`;
  if (days >= 60) return `${Math.floor(days / 30)} meses antes ${deDesastre(desastre)}`;
  return `${days} días antes ${deDesastre(desastre)}`;
}

/**
 * El cruce de dueños: si el representante legal ya lo es de otra empresa inscrita, se avisa y el tope se cuenta
 * entre las dos (`providerRoom`). No rechaza: tener dos empresas es legal; repartirse un tope entre ellas, no.
 */
export function cruceDeDueno(provider: Pick<Provider, "nit" | "rep">, inscritos: Provider[], source: string): Check[] {
  const otras = delMismoDueno(provider, inscritos);
  if (otras.length === 0) return [];
  const nombres = otras.map((item) => item.name).join(" y ");
  return [
    {
      text: `Su representante legal también lo es de ${nombres}, ya ${otras.length === 1 ? "inscrita" : "inscritas"}: para el tope cuentan como una sola empresa`,
      source,
      state: "espera",
    },
  ];
}

export interface Resultado {
  provider: Provider;
  cap: number;
  /** La regla del tiempo en palabras, en segunda persona. */
  rule: string;
  /** Si se creó después del desastre. */
  nueva: boolean;
  /** Lo que Jev calcula: qué tanto lo que vende tiene que ver con su actividad, de 0 a 100. Solo en la simulada. */
  jev?: number;
  /** El representante legal que se consultó, en una revisión en vivo. */
  representante?: Representante | null;
}

/**
 * Las revisiones de una inscripción, en el orden en que se consultan: RUES (existe, está activa y cuándo se
 * constituyó frente al desastre), DIAN (RUT al día y su actividad), Procuraduría y Contraloría, y Jev.
 * Si se creó después del desastre o lo que vende no cuadra con su actividad, queda en revisión.
 */
export function inscribir(borrador: Borrador, emergencia: Emergencia, inscritos: Provider[] = [], hoy = HOY): Resultado {
  const seed = semilla(borrador.nit);
  const desastre = desastreDe(emergencia);
  const nueva = borrador.founded >= emergencia.start;
  const vende = rubrosEn(borrador.sells);
  const actividad = ACTIVIDAD[vende[0] ?? "otro"];
  const coinciden = borrador.rubros.filter((rubro) => vende.includes(rubro)).length;

  // Jev: alto si lo que vende y los rubros que eligió cuadran; bajo si no tienen nada que ver.
  const jev =
    coinciden === borrador.rubros.length && coinciden > 0 ? 90 + (seed % 9) : coinciden > 0 ? 58 + (seed % 15) : 3 + (seed % 12);

  const checks: Check[] = [
    { text: `Existe y su matrícula mercantil está activa`, source: "RUES (simulado)", state: "girada" },
    nueva
      ? {
          text: `Se constituyó el ${dateLong(borrador.founded)}, ${daysBetween(emergencia.start, borrador.founded)} días después ${deDesastre(desastre)}`,
          source: "RUES (simulado)",
          state: "frenada",
        }
      : {
          text: `Se constituyó el ${dateLong(borrador.founded)}, ${edad(borrador.founded, emergencia.start, desastre)}`,
          source: "RUES (simulado)",
          state: "girada",
        },
    { text: `RUT activo y al día. Actividad registrada: ${actividad.charAt(0).toLowerCase()}${actividad.slice(1)}`, source: "DIAN (simulado)", state: "girada" },
    { text: "Sin multas, sanciones ni fallos fiscales", source: "Procuraduría y Contraloría (simulado)", state: "girada" },
    { text: `¿Lo que vende tiene relación con su actividad? ${jev} % sí`, source: "Jev", state: jev >= 50 ? "girada" : "frenada" },
    ...cruceDeDueno({ nit: formatNit(borrador.nit), rep: borrador.rep }, inscritos, "RUES (simulado)"),
  ];

  const status: ProviderStatus = checks.some((check) => check.state === "frenada") ? "revision" : "validado";
  const provider: Provider = {
    nit: formatNit(borrador.nit),
    name: borrador.name.trim(),
    sells: borrador.sells.trim(),
    rubros: borrador.rubros,
    founded: borrador.founded,
    registered: hoy,
    status,
    checks,
    fuente: "simulado",
    rep: borrador.rep,
  };
  const { cap } = capFor(provider, emergencia.start);
  return { provider, cap, rule: reglaEnPalabras(provider, emergencia), nueva, jev };
}

/**
 * La inscripción con lo que respondieron las fuentes oficiales. La razón social y la fecha de constitución del
 * RUES mandan sobre las escritas a mano. Rojo en cualquier fuente rechaza; amarillo deja en revisión. El tope es
 * el menor entre la regla del tiempo y lo que su trayectoria en SECOP permite.
 */
export function inscribirReal(
  borrador: Borrador,
  emergencia: Emergencia,
  respuestas: Respuestas,
  repUsado: Representante | null,
  inscritos: Provider[] = [],
  hoy = HOY,
): Resultado {
  const nit = digitsOf(borrador.nit).slice(0, 9);
  const perfil = perfilDesdeCroma(respuestas, { nit, rubros: borrador.rubros, start: emergencia.start, desastre: desastreDe(emergencia), repUsado });
  // Sin fecha del RUES ni escrita, se toma el día de hoy: queda como creada después del desastre, lo más prudente.
  const founded = perfil.founded ?? (/^\d{4}-\d{2}-\d{2}$/.test(borrador.founded) ? borrador.founded : hoy);
  const provider: Provider = {
    nit: formatNit(borrador.nit),
    name: perfil.name || borrador.name.trim() || `NIT ${formatNit(borrador.nit)}`,
    sells: borrador.sells.trim(),
    rubros: borrador.rubros,
    founded,
    registered: hoy,
    status: perfil.status,
    checks: perfil.checks,
    fuente: "croma",
    trayectoria: perfil.trayectoria,
    rep: perfil.representante ? { nombre: perfil.representante.nombre, doc: `${perfil.representante.tipo} ${perfil.representante.doc}` } : undefined,
  };
  provider.checks = [...provider.checks, ...cruceDeDueno(provider, inscritos, "RUES")];
  const { cap } = capFor(provider, emergencia.start);
  return { provider, cap, rule: reglaEnPalabras(provider, emergencia), nueva: founded >= emergencia.start, representante: perfil.representante };
}

/* ---------- La regla del tiempo, en segunda persona ---------- */

/** Por qué tu tope es el que es, en una frase. Usa los mismos tramos que `capFor`. */
export function reglaEnPalabras(provider: Provider, emergencia: Emergencia): string {
  const { cap } = capFor(provider, emergencia.start);
  if (provider.status === "rechazado") return "No pasaste la validación: no puedes recibir plata de esta emergencia";
  if (provider.trayectoria && provider.trayectoria.cap < capDelTiempo(provider, emergencia.start).cap) {
    return `Tu tope lo fija tu trayectoria. ${provider.trayectoria.razon}: tope de ${money(cap)}`;
  }
  if (provider.founded >= emergencia.start) {
    return `Tu empresa se creó después ${deDesastre(desastreDe(emergencia))}: tope de ${money(NEW_COMPANY_CAP)} y la revisa una persona`;
  }
  const days = daysBetween(emergencia.start, provider.registered);
  if (days <= 0) return `Ya estabas inscrita antes de la emergencia: tope completo de ${money(cap)}`;
  if (cap === BANDS[0].cap) return `Te inscribiste el día ${days} de la emergencia, dentro de los primeros 30: tope completo de ${money(cap)}`;
  return `Te inscribiste el día ${days} de la emergencia: tope de ${money(cap)}`;
}

/** En qué tramo de la regla del tiempo queda un proveedor: el índice de `BANDS`, o "nueva". */
export function tramoDe(provider: Pick<Provider, "founded" | "registered">, start: string): number | "nueva" {
  if (provider.founded >= start) return "nueva";
  const days = daysBetween(start, provider.registered);
  const index = BANDS.findIndex((band) => days <= band.to);
  return index === -1 ? BANDS.length - 1 : index;
}
