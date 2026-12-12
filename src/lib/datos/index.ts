import { ATRATO } from "./atrato";
import { MOJANA } from "./mojana";
import { TERREMOTO } from "./terremoto";
import type { Emergencia, EmergenciaId } from "./tipos";

export * from "./comun";
export * from "./tipos";

/** El día de hoy en la demo. Fijo para que el servidor y el navegador muestren lo mismo. */
export const HOY = "2026-12-12";

/** Activas primero, la más reciente arriba; después las cerradas. */
export const EMERGENCIAS: Emergencia[] = [TERREMOTO, MOJANA, ATRATO];

export const DEFAULT_EMERGENCIA: EmergenciaId = "terremoto-2026";

export const findEmergencia = (id: string) => EMERGENCIAS.find((emergencia) => emergencia.id === id);

export const isEmergenciaId = (id: string): id is EmergenciaId => EMERGENCIAS.some((emergencia) => emergencia.id === id);
