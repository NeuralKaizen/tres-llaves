// El perfil de un proveedor a partir de fuentes oficiales, consultadas con Croma: RUES (matrícula, actividad y
// representante legal), SECOP (contratos previos y sanciones), Procuraduría, Contaduría y Contraloría. De ahí
// salen las revisiones del expediente, si queda validada, en revisión o rechazada, y el monto máximo que su
// trayectoria permite. Aquí no se consulta nada: `consulta.ts` trae las respuestas y este archivo las lee.

import { dateLong, daysBetween, money, rubroName, type Check, type KeyState, type ProviderStatus, type RubroId } from "@/lib/llaves";

export type FuenteId = "rues" | "secop" | "procuraduria" | "contaduria" | "procuraduriaRep" | "contraloria";

export const FUENTES: { id: FuenteId; name: string; what: string }[] = [
  { id: "rues", name: "RUES", what: "Matrícula, actividad y representante legal" },
  { id: "secop", name: "SECOP", what: "Contratos previos y sanciones" },
  { id: "procuraduria", name: "Procuraduría", what: "Antecedentes de la empresa" },
  { id: "contaduria", name: "Contaduría", what: "Boletín de deudores morosos" },
  { id: "procuraduriaRep", name: "Procuraduría", what: "Antecedentes del representante legal" },
  { id: "contraloria", name: "Contraloría", what: "Responsabilidad fiscal del representante legal" },
];

/** Lo que responde /api/croma por cada fuente. */
export interface Respuesta {
  estado: "ok" | "error" | "pendiente" | "no_aplica";
  data?: unknown;
  job?: string;
  codigo?: string;
  mensaje?: string;
}

export interface Representante {
  nombre: string;
  doc: string;
  tipo: "CC" | "CE";
  rol: string;
}

export type Respuestas = Partial<Record<FuenteId, Respuesta>>;

/* ---------- Lectura sin suposiciones de lo que llega ---------- */

const rec = (value: unknown): Record<string, unknown> => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const str = (value: unknown): string => (typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "");
const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : Number(value) > 0 ? Number(value) : 0);
const day = (value: unknown): string | null => (/^\d{4}-\d{2}-\d{2}/.test(str(value)) ? str(value).slice(0, 10) : null);
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const datos = (respuesta: Respuesta | undefined) => (respuesta?.estado === "ok" && respuesta.data ? rec(respuesta.data) : null);

/* ---------- Representante legal ---------- */

const tipoDoc = (value: unknown): "CC" | "CE" | null => {
  const text = plain(str(value));
  if (text === "" || text === "cc" || text.includes("cedula de ciudadania")) return "CC";
  if (text === "ce" || text.includes("extranjeria")) return "CE";
  return null;
};

/** El representante legal según la cuenta del proveedor en SECOP II, si tiene cédula. Llega en un segundo. */
export function repDesdeSecop(data: unknown, nit: string): Representante | null {
  const supplier = rec(rec(data).supplier);
  const doc = str(supplier.legal_rep_document).replace(/\D/g, "");
  const tipo = str(supplier.legal_rep_document_type) ? tipoDoc(supplier.legal_rep_document_type) : null;
  if (!tipo || !/^\d{4,15}$/.test(doc) || doc === nit) return null;
  return { nombre: str(supplier.legal_rep_name), doc, tipo, rol: "Representante legal (SECOP)" };
}

/** El representante legal según RUES: el principal; si no tiene cédula colombiana, el primer suplente que sí. */
export function repDesdeRues(data: unknown): { rep: Representante | null; sinCedula: string | null } {
  const reps = arr(rec(data).related_parties)
    .map(rec)
    .filter((party) => /representante legal/i.test(str(party.role)))
    .sort((a, b) => Number(/suplente/i.test(str(a.role))) - Number(/suplente/i.test(str(b.role))));
  for (const party of reps) {
    const tipo = tipoDoc(party.document_type);
    const doc = str(party.document_number);
    if (tipo && /^\d{4,15}$/.test(doc)) return { rep: { nombre: str(party.name), doc, tipo, rol: str(party.role) }, sinCedula: null };
  }
  return { rep: null, sinCedula: reps.length ? str(reps[0].name) : null };
}

/* ---------- Actividad económica frente a lo que vende ---------- */

// Prefijos CIIU (rev. 4 A.C.) compatibles con cada rubro. 4690, comercio al por mayor no especializado, sirve para todos.
const CIIU_RUBRO: Record<RubroId, string[]> = {
  agua: ["36", "37", "39", "1104", "4290", "4322", "4630", "4632", "4659", "4663", "4711", "4719", "4723", "4923"],
  albergue: ["13", "14", "16", "22", "25", "31", "4111", "4112", "4290", "4641", "4642", "4649", "4659", "4663", "4719", "4752", "55"],
  salud: ["21", "3250", "4645", "4649", "4659", "4773", "4774", "86", "87"],
  alimentacion: ["01", "02", "03", "10", "11", "4620", "4631", "4632", "4711", "4719", "4721", "4722", "4723", "4729", "56"],
  aseo: ["1709", "2023", "4645", "4649", "4711", "4719", "4773"],
};

/** Qué rubros de los que dice atender no tienen nada que ver con sus códigos CIIU. Null si no hay con qué comparar. */
export function ciiuCompatible(ciius: string[], rubros: RubroId[]): { ok: boolean; sin: RubroId[] } | null {
  if (!ciius.length || !rubros.length) return null;
  if (ciius.some((code) => code.startsWith("4690"))) return { ok: true, sin: [] };
  const sin = rubros.filter((rubro) => !CIIU_RUBRO[rubro].some((prefix) => ciius.some((code) => code.startsWith(prefix))));
  return { ok: sin.length < rubros.length, sin };
}

/** Los rubros que permite una actividad registrada. El comercio no especializado (4690) no dice cuáles: ninguno. */
export function rubrosDeCiiu(ciius: string[]): RubroId[] {
  return (Object.keys(CIIU_RUBRO) as RubroId[]).filter((rubro) => CIIU_RUBRO[rubro].some((prefix) => ciius.some((code) => code.startsWith(prefix))));
}

/** Lo que el RUES dice de una empresa, para llenar su expediente apenas se registra con el NIT. */
export interface DatosRues {
  name: string;
  /** AAAA-MM-DD, o vacía si el RUES no la trae. */
  founded: string;
  /** Su actividad principal como la registró en la cámara de comercio. */
  actividad: string;
  ciius: string[];
  rubros: RubroId[];
}

/** Null si el RUES no respondió o no tiene ese NIT. */
export function datosDesdeRues(respuesta: Respuesta): DatosRues | null {
  const rues = datos(respuesta);
  if (!rues || !rues.found) return null;
  const entity = rec(rues.entity);
  const actividades = [entity.primary_activity, entity.secondary_activity, entity.ciiu_3, entity.ciiu_4].map(rec);
  const ciius = actividades.map((activity) => str(activity.code)).filter(Boolean);
  const principal = str(actividades[0]?.description);
  return {
    name: str(entity.name),
    founded: day(entity.registration_date) ?? "",
    actividad: principal ? `${principal.charAt(0).toUpperCase()}${principal.slice(1).toLowerCase()}` : "",
    ciius,
    rubros: rubrosDeCiiu(ciius),
  };
}

/* ---------- El perfil ---------- */

export interface Contexto {
  nit: string;
  rubros: RubroId[];
  /** Inicio de la emergencia, AAAA-MM-DD. */
  start: string;
  /** "el terremoto", "la inundación". */
  desastre: string;
  /** El representante que se consultó, si salió de SECOP antes de que respondiera RUES. */
  repUsado?: Representante | null;
}

export interface PerfilReal {
  /** Razón social como la publica RUES (o SECOP si RUES no la tiene). */
  name: string;
  /** Fecha de constitución según RUES. */
  founded: string | null;
  status: ProviderStatus;
  checks: Check[];
  /** Monto máximo por trayectoria, en millones, y la razón en una frase. */
  trayectoria: { cap: number; razon: string };
  representante: Representante | null;
}

// Topes por trayectoria, en millones de pesos.
export const TOPE_SIN_CONTRATOS = 80;
export const TOPE_MAXIMO = 5000;
export const TOPE_CREADA_DESPUES = 30;
/** El tope es este número de veces el mayor contrato que ha tenido con el Estado. */
export const VECES_MAYOR_CONTRATO = 3;

const deDesastre = (desastre: string) => (desastre.startsWith("el ") ? `del ${desastre.slice(3)}` : `de ${desastre}`);
const noRespondio = (respuesta: Respuesta | undefined) => (respuesta?.mensaje ? `No respondió (${respuesta.mensaje}): hay que verificarlo a mano` : "No respondió: hay que verificarlo a mano");

/**
 * Lee las respuestas de las fuentes y arma el expediente: una revisión por fuente, en el orden en que se muestran.
 * Rojo en cualquier fuente rechaza; amarillo deja en revisión de una persona.
 */
export function perfilDesdeCroma(respuestas: Respuestas, contexto: Contexto): PerfilReal {
  const checks: Check[] = [];
  const add = (source: string, state: KeyState, text: string) => checks.push({ source, state, text });
  const year = Number(contexto.start.slice(0, 4));
  let name = "";
  let founded: string | null = null;
  let sinRenovar = false;
  let representante: Representante | null = null;
  let sinCedula: string | null = null;

  /* RUES: existe, está activa, cuándo se constituyó y a qué se dedica */
  const rues = datos(respuestas.rues);
  if (rues && rues.found) {
    const entity = rec(rues.entity);
    name = str(entity.name);
    founded = day(entity.registration_date);
    const status = str(entity.registration_status);
    const chamber = str(entity.chamber_name);
    const renewed = num(entity.last_renewed_year);
    const liquidacion = /LIQUIDACI[OÓ]N/i.test(name);
    sinRenovar = renewed > 0 && renewed < year;
    if (liquidacion) add("RUES", "frenada", "La sociedad está en liquidación");
    else if (status !== "ACTIVA") add("RUES", "frenada", `Su matrícula mercantil está ${status ? status.toLowerCase() : "sin activar"}`);
    else if (sinRenovar) add("RUES", "espera", `Matrícula activa${chamber ? ` en ${chamber}` : ""}, pero renovada por última vez para ${renewed}`);
    else add("RUES", "girada", `Matrícula activa${chamber ? ` en ${chamber}` : ""}${renewed ? `, renovada para ${renewed}` : ""}`);

    if (founded) {
      const despues = daysBetween(contexto.start, founded);
      if (despues >= 0) add("RUES", "espera", `Se constituyó el ${dateLong(founded)}, ${despues} días después ${deDesastre(contexto.desastre)}`);
      else add("RUES", "girada", `Se constituyó el ${dateLong(founded)}, antes ${deDesastre(contexto.desastre)}`);
    }

    const actividades = [entity.primary_activity, entity.secondary_activity, entity.ciiu_3, entity.ciiu_4].map(rec);
    const ciius = actividades.map((activity) => str(activity.code)).filter(Boolean);
    const compatible = ciiuCompatible(ciius, contexto.rubros);
    const principal = str(actividades[0]?.description);
    const actividad = `CIIU ${ciius.join(", ")}${principal ? `, ${principal.charAt(0).toLowerCase()}${principal.slice(1)}` : ""}`;
    if (compatible && !compatible.ok) add("RUES", "espera", `Su actividad registrada (${actividad}) no corresponde a ningún rubro que dice atender`);
    else if (compatible && compatible.sin.length) add("RUES", "girada", `Actividad registrada: ${actividad}. Sin relación con ${compatible.sin.map(rubroName).join(", ")}`);
    else if (compatible) add("RUES", "girada", `Actividad registrada: ${actividad}`);

    const reps = repDesdeRues(rues);
    representante = reps.rep;
    sinCedula = reps.sinCedula;
  } else if (rues) {
    add("RUES", "frenada", "Ninguna matrícula mercantil tiene ese NIT");
  } else {
    add("RUES", "espera", noRespondio(respuestas.rues));
  }
  // Si la consulta del representante salió de SECOP, se informa sobre esa persona.
  if (contexto.repUsado && contexto.repUsado.doc !== representante?.doc) representante = contexto.repUsado;

  /* SECOP: trayectoria con el Estado */
  const secop = datos(respuestas.secop);
  let contratos = 0;
  let mayor = 0;
  let sanciones = 0;
  if (secop) {
    const contractor = rec(secop.as_contractor);
    contratos = num(contractor.contracts);
    sanciones = num(contractor.sanctions);
    mayor = Math.max(0, ...arr(contractor.largest_contracts).map((contract) => num(rec(contract).value_with_additions))) / 1_000_000;
    if (!name) name = str(rec(secop.supplier).name);
    const desde = str(contractor.first_contract_date).slice(0, 4);
    if (sanciones > 0) add("SECOP", "frenada", `${sanciones} ${sanciones === 1 ? "sanción registrada" : "sanciones registradas"} como contratista del Estado`);
    else if (contratos > 0) add("SECOP", "girada", `${contratos.toLocaleString("es-CO")} contratos con el Estado${desde ? ` desde ${desde}` : ""}, el mayor por ${money(mayor)}. Sin sanciones`);
    else add("SECOP", "espera", "Sin contratos previos con el Estado");
  } else {
    add("SECOP", "espera", noRespondio(respuestas.secop));
  }

  /* Procuraduría: la empresa y su representante legal */
  const procuraduria = (id: "procuraduria" | "procuraduriaRep", sobre: string) => {
    const respuesta = respuestas[id];
    if (!respuesta || respuesta.estado === "no_aplica") return;
    const data = datos(respuesta);
    if (!data) add("Procuraduría", "espera", `${sobre}: ${noRespondio(respuesta).charAt(0).toLowerCase()}${noRespondio(respuesta).slice(1)}`);
    else if (data.has_records) add("Procuraduría", "frenada", `${sobre} tiene antecedentes disciplinarios${str(data.status) ? `: ${str(data.status)}` : ""}`);
    else add("Procuraduría", "girada", `${sobre} no tiene antecedentes disciplinarios`);
  };
  procuraduria("procuraduria", "La empresa");
  const quien = representante?.nombre ? `Su representante legal, ${representante.nombre},` : "Su representante legal";
  procuraduria("procuraduriaRep", quien);

  /* Contraloría: solo personas, se consulta al representante legal */
  const contraloria = respuestas.contraloria;
  if (contraloria?.estado === "no_aplica") {
    add("Contraloría", "espera", sinCedula ? `El representante legal (${sinCedula}) no tiene cédula colombiana: hay que verificarlo a mano` : "No hay representante legal con cédula para consultar: hay que verificarlo a mano");
  } else if (contraloria) {
    const data = datos(contraloria);
    if (!data) add("Contraloría", "espera", noRespondio(contraloria));
    else if (data.is_fiscal_responsible) add("Contraloría", "frenada", `${quien} está reportado como responsable fiscal`);
    else add("Contraloría", "girada", `${quien} no está reportado como responsable fiscal`);
  }

  /* Contaduría: boletín de deudores morosos del Estado */
  const contaduria = datos(respuestas.contaduria);
  if (contaduria) {
    if (contaduria.reported) add("Contaduría", "espera", "Aparece en el Boletín de Deudores Morosos del Estado");
    else add("Contaduría", "girada", "No está en el Boletín de Deudores Morosos del Estado");
  } else if (respuestas.contaduria) {
    add("Contaduría", "espera", noRespondio(respuestas.contaduria));
  }

  /* Resultado y monto máximo por trayectoria */
  const status: ProviderStatus = checks.some((check) => check.state === "frenada") ? "rechazado" : checks.some((check) => check.state === "espera") ? "revision" : "validado";
  let cap = contratos > 0 ? Math.min(Math.max(VECES_MAYOR_CONTRATO * mayor, TOPE_SIN_CONTRATOS), TOPE_MAXIMO) : TOPE_SIN_CONTRATOS;
  let razon =
    contratos > 0
      ? `El mayor contrato con el Estado fue de ${money(mayor)} y el tope es ${VECES_MAYOR_CONTRATO} veces ese valor`
      : "Sin contratos previos con el Estado en SECOP";
  if (founded && daysBetween(contexto.start, founded) >= 0 && cap > TOPE_CREADA_DESPUES) {
    cap = TOPE_CREADA_DESPUES;
    razon = `La empresa se creó después ${deDesastre(contexto.desastre)}`;
  }
  if (sinRenovar) {
    cap /= 2;
    razon += ", y la matrícula sin renovar lo deja a la mitad";
  }
  if (status === "rechazado") cap = 0;

  return { name, founded, status, checks, trayectoria: { cap: Math.round(cap * 10) / 10, razon }, representante };
}
