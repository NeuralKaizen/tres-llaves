// La foto de los datos públicos, lista para leer desde el servidor: rutas /api/publico y componentes
// de servidor. No la importes en un componente "use client": pesa más de 1 MB. Desde el navegador,
// usa las rutas /api/publico.

import data from "@/data/publico/foto.json";

import type { Clase, Contrato, Departamento, Foto, Municipio } from "./tipos";

export type * from "./tipos";
export { CONTEXTO, cifra } from "./contexto";
export { DECRETOS, DEPARTAMENTOS_EN_ZONA, EPICENTRO, SISMO } from "./zonas";

export const foto = data as unknown as Foto;

/** Lo de arriba de la página: totales, fuentes y definición, sin las listas largas. */
export function resumen() {
  const { contratos, municipios, ...rest } = foto;
  void contratos;
  void municipios;
  return rest;
}

export interface FiltroMunicipios {
  /** Código DANE del departamento ("27") o su nombre ("Chocó"). */
  departamento?: string;
  /** Solo los de la zona de emergencia. */
  zona?: boolean;
  /** Solo los que tienen contratos. */
  conContratos?: boolean;
  orden?: "valor" | "porHabitante" | "contratos" | "poblacion" | "ipm";
}

const sameDepartment = (item: { departamento: string | null; departamentoCodigo: string | null }, wanted: string) =>
  item.departamentoCodigo === wanted || item.departamento?.localeCompare(wanted, "es", { sensitivity: "base" }) === 0;

export function municipios(filtro: FiltroMunicipios = {}): Municipio[] {
  const sort: Record<NonNullable<FiltroMunicipios["orden"]>, (item: Municipio) => number> = {
    valor: (item) => item.valor,
    porHabitante: (item) => item.valorPorHabitante,
    contratos: (item) => item.contratos,
    poblacion: (item) => item.poblacion,
    ipm: (item) => item.ipm ?? -1,
  };
  const by = sort[filtro.orden ?? "valor"];
  return foto.municipios
    .filter((item) => !filtro.departamento || sameDepartment(item, filtro.departamento))
    .filter((item) => !filtro.zona || item.enZona)
    .filter((item) => !filtro.conContratos || item.contratos > 0)
    .sort((a, b) => by(b) - by(a));
}

export const municipio = (codigo: string): Municipio | undefined => foto.municipios.find((item) => item.codigo === codigo);

export const departamentos = (): Departamento[] => foto.departamentos;

export interface FiltroContratos {
  municipio?: string;
  departamento?: string;
  clase?: Clase;
  directo?: boolean;
  /** Palabras en el objeto, la entidad o el proveedor. */
  q?: string;
  orden?: "fecha" | "valor";
  limite?: number;
  desde?: number;
}

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function contratos(filtro: FiltroContratos = {}): { total: number; contratos: Contrato[] } {
  const words = plain(filtro.q ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const list = foto.contratos
    .filter((item) => item.clase === (filtro.clase ?? "sismo"))
    .filter((item) => !filtro.municipio || item.municipio === filtro.municipio)
    .filter((item) => !filtro.departamento || sameDepartment(item, filtro.departamento))
    .filter((item) => filtro.directo === undefined || item.directo === filtro.directo)
    .filter((item) => {
      if (words.length === 0) return true;
      const text = plain(`${item.objeto} ${item.entidad} ${item.proveedor}`);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => (filtro.orden === "valor" ? b.valor - a.valor : b.fecha.localeCompare(a.fecha)) || a.id.localeCompare(b.id));
  const desde = Math.max(0, filtro.desde ?? 0);
  const limite = Math.min(500, Math.max(1, filtro.limite ?? 50));
  return { total: list.length, contratos: list.slice(desde, desde + limite) };
}
