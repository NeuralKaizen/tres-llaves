// Qué contratos cuentan como gasto del terremoto, dónde se ejecutan y cómo se llaman los municipios.

import { key } from "../territory";
import type { Clase, RawContract, RawMunicipality } from "./tipos";

/** Sin tildes y en minúscula, para buscar palabras. */
const plain = (text: string | null) =>
  (text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Frases de normas de construcción que dicen "sismo" sin hablar del terremoto: "norma sismo resistente",
// "NSR-10", "vulnerabilidad sísmica". Se quitan antes de buscar la mención al terremoto.
const STRUCTURAL = /sismo\s*-?\s*resist\w*|sismorresist\w*|nsr\s*-?\s*10|microzonificacion sismica|vulnerabilidad sismica|norma sismica/g;

// La mención al terremoto: "terremoto", "sismo", "sismos", "evento sísmico", "10 de agosto de 2026".
const QUAKE = /terremoto|\bsismos?\b|evento sismico|movimiento sismico|actividad sismica|10 de agosto de 2026/;

const URGENCY = /urgencia manifiesta/;

/**
 * "sismo" si el objeto o la justificación hablan del terremoto; "urgencia" si se firmó por urgencia
 * manifiesta sin decir para qué emergencia; nada si "sismo" solo aparece como norma de construcción.
 */
export function classify(contract: Pick<RawContract, "object" | "justification">): Clase | null {
  const text = `${plain(contract.object)} ${plain(contract.justification)}`;
  if (QUAKE.test(text.replace(STRUCTURAL, " "))) return "sismo";
  if (URGENCY.test(text)) return "urgencia";
  return null;
}

/** Contratación directa: se escoge al contratista sin competencia entre oferentes. */
export const isDirect = (modality: string | null) => plain(modality).includes("contratacion directa");

export const isUrgency = (justification: string | null) => URGENCY.test(plain(justification));

/* ---------- Municipios ---------- */

// Nombres que SECOP escribe distinto al DANE. Las llaves ya van sin tildes y en mayúscula.
const DEPARTMENT_ALIASES: Record<string, string> = {
  BOGOTA: "11",
  "BOGOTA D C": "11",
  "DISTRITO CAPITAL DE BOGOTA": "11",
  "SAN ANDRES": "88",
  "ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA": "88",
};

const CITY_ALIASES: Record<string, string> = {
  BOGOTA: "BOGOTA D C",
  "SANTIAGO DE CALI": "CALI",
  BUGA: "GUADALAJARA DE BUGA",
  CARTAGENA: "CARTAGENA DE INDIAS",
  PIENDAMO: "PIENDAMO TUNIA",
  "SANTAFE DE ANTIOQUIA": "SANTA FE DE ANTIOQUIA",
  "EL ESPINAL": "ESPINAL",
  CUCUTA: "SAN JOSE DE CUCUTA",
  TUMACO: "SAN ANDRES DE TUMACO",
  MARIQUITA: "SAN SEBASTIAN DE MARIQUITA",
};

const UNDEFINED = new Set(["", "NO DEFINIDO", "COLOMBIA"]);

export interface Resolver {
  municipality(contract: RawContract): RawMunicipality | null;
  department(contract: RawContract): string | null;
}

/** Busca el municipio de ejecución: primero el lugar de SECOP II, luego el de SECOP I y al final la ciudad de la entidad. */
export function resolver(municipalities: RawMunicipality[]): Resolver {
  const departments = new Map<string, string>();
  const byName = new Map<string, RawMunicipality>();
  for (const item of municipalities) {
    departments.set(key(item.department), item.departmentCode);
    byName.set(`${item.departmentCode}|${key(item.name)}`, item);
  }

  const departmentCode = (name: string | null) => {
    const clean = key(name);
    return DEPARTMENT_ALIASES[clean] ?? departments.get(clean) ?? null;
  };

  const find = (department: string | null, city: string | null) => {
    const code = departmentCode(department);
    const name = key(city);
    if (!code || UNDEFINED.has(name)) return null;
    return byName.get(`${code}|${name}`) ?? byName.get(`${code}|${CITY_ALIASES[name] ?? ""}`) ?? null;
  };

  const candidates = (contract: RawContract): [string | null, string | null][] => {
    const list: [string | null, string | null][] = [];
    const parts = (contract.location ?? "").split(",").map((part) => part.trim());
    if (parts.length >= 3) list.push([parts[1], parts[2]]);
    for (const city of (contract.executionLocations ?? "").split(/[;|]/)) {
      if (city.trim()) list.push([contract.entityDepartment, city.trim()]);
    }
    list.push([contract.entityDepartment, contract.entityCity]);
    return list;
  };

  return {
    municipality(contract) {
      for (const [department, city] of candidates(contract)) {
        const found = find(department, city);
        if (found) return found;
      }
      return null;
    },
    department(contract) {
      for (const [department] of candidates(contract)) {
        const code = departmentCode(department);
        if (code) return code;
      }
      return null;
    },
  };
}

/* ---------- Nombres para leer ---------- */

const SMALL = new Set(["de", "del", "la", "las", "los", "el", "y", "e"]);

/** "SAN JOSÉ DEL PALMAR" → "San José del Palmar"; "BOGOTÁ, D.C." → "Bogotá, D.C.". */
export function titleCase(name: string): string {
  return name
    .toLowerCase()
    .split(/(\s+|-)/)
    .map((word, index) => {
      if (/^\s+$|^-$/.test(word)) return word;
      if (/^d\.c\.?$/.test(word)) return "D.C.";
      if (index > 0 && SMALL.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join("");
}

/** Lo que se muestra de un objeto de contrato: sin saltos de línea y sin gritar. */
export function readableObject(object: string | null, max = 280): string {
  const clean = (object ?? "Sin objeto").replace(/\s+/g, " ").trim();
  // SECOP I trae el texto en mayúsculas con las vocales tildadas dañadas ("ADQUISICIoN"): si casi todo
  // está en mayúscula, se pasa a oración.
  const letters = clean.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, "");
  const upper = letters.replace(/[^A-ZÁÉÍÓÚÑ]/g, "").length;
  const shouting = letters.length > 0 && upper / letters.length > 0.8;
  const sentence = shouting ? clean.charAt(0) + clean.slice(1).toLowerCase() : clean;
  return sentence.length > max ? `${sentence.slice(0, max - 1).trimEnd()}…` : sentence;
}
