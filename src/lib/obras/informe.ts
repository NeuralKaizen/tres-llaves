// El informe semanal de interventoría: todo lo que dice sale de los folios, las mediciones y las anotaciones de la
// semana. La interventoría solo escribe el concepto y firma.

import { addDays, daysBetween } from "@/lib/llaves";

import type { ObraVista } from "./calculo";

export interface SemanaObra {
  /** El número de la semana de obra, contando desde el acta de inicio. */
  numero: number;
  desde: string;
  hasta: string;
  /** Folios firmados en la semana, y de esos cuántos midió la interventoría. */
  folios: number;
  medidos: number;
  porMedir: number;
  noCoinciden: number;
  /** Días hábiles de la semana sin folio. */
  sinFolio: number;
  /** Personas por día trabajado, en promedio. */
  personal: number;
  incidentes: number;
  fotos: number;
  /** Lo reportado y lo medido en la semana, por hito. */
  ejecutado: { hito: string; unit: string; reportado: number; medido: number }[];
  notasNuevas: number;
  notasVencidas: number;
  notasAbiertas: number;
}

/** La semana que va del lunes a hoy, con lo que dejó en la bitácora. */
export function semanaDe(vista: ObraVista): SemanaObra {
  const dia = new Date(`${vista.hoy}T12:00:00Z`).getUTCDay();
  const desde = addDays(vista.hoy, -((dia + 6) % 7));
  const hasta = vista.hoy;
  const dentro = (fecha: string) => fecha >= desde && fecha <= hasta;
  const reportes = vista.reportes.filter((reporte) => dentro(reporte.fecha));
  const trabajados = reportes.filter((reporte) => reporte.trabajado);
  const ejecutado = new Map<string, { hito: string; unit: string; reportado: number; medido: number }>();
  for (const reporte of trabajados) {
    if (!reporte.hito) continue;
    const fila = ejecutado.get(reporte.hito) ?? { hito: reporte.hitoName ?? reporte.hito, unit: reporte.unit ?? "", reportado: 0, medido: 0 };
    fila.reportado += reporte.cantidad ?? 0;
    if (reporte.estado === "confirmado") fila.medido += reporte.recibido;
    ejecutado.set(reporte.hito, fila);
  }
  return {
    numero: Math.max(1, Math.floor(daysBetween(vista.obra.inicio, desde) / 7) + 1),
    desde,
    hasta,
    folios: reportes.length,
    medidos: trabajados.filter((reporte) => reporte.estado === "confirmado").length,
    porMedir: trabajados.filter((reporte) => reporte.estado === "pendiente").length,
    noCoinciden: trabajados.filter((reporte) => reporte.estado === "no-coincide").length,
    sinFolio: vista.dias.filter((item) => dentro(item.fecha) && item.estado === "sin-reporte").length,
    personal: trabajados.length ? Math.round(trabajados.reduce((total, reporte) => total + reporte.personal, 0) / trabajados.length) : 0,
    incidentes: trabajados.reduce((total, reporte) => total + (reporte.sst?.incidentes ?? 0), 0),
    fotos: reportes.reduce((total, reporte) => total + reporte.galeria.length, 0),
    ejecutado: [...ejecutado.values()],
    notasNuevas: vista.notas.filter((nota) => dentro(nota.fecha)).length,
    notasVencidas: vista.notas.filter((nota) => nota.estado === "vencida").length,
    notasAbiertas: vista.notasAbiertas.length,
  };
}
