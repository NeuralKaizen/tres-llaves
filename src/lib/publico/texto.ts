// Para decirle los números a la gente: "$324.503 millones", "8 de cada 10", "$281.934 por habitante".
// Sirve en el servidor y en el navegador (no importa la foto).

const whole = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
const longDate = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Pesos como se dicen en Colombia: "$1,2 billones" (un billón es un millón de millones),
 * "$324.503 millones", "$85 millones", "$759.000".
 */
export function pesos(valor: number): string {
  const sign = valor < 0 ? "-" : "";
  const value = Math.abs(valor);
  if (value >= 1e12) return `${sign}$${oneDecimal.format(value / 1e12)} ${value / 1e12 >= 2 ? "billones" : "billón"}`;
  if (value >= 1e6) return `${sign}$${whole.format(Math.round(value / 1e6))} millones`;
  return `${sign}$${whole.format(Math.round(value))}`;
}

/** "$324,5 mil millones": más corto para un contador grande. */
export function pesosCortos(valor: number): string {
  const value = Math.abs(valor);
  if (value >= 1e12) return pesos(valor);
  if (value >= 1e9) return `$${oneDecimal.format(valor / 1e9)} mil millones`;
  return pesos(valor);
}

export const numero = (valor: number) => whole.format(valor);

/** "81 %". */
export const porcentaje = (parte: number, total: number) => (total > 0 ? `${whole.format((parte / total) * 100)}\u00a0%` : "0\u00a0%");

/** "8 de cada 10". Redondea a la décima más cercana; si es muy poco, "menos de 1 de cada 10". */
export function deCadaDiez(parte: number, total: number): string {
  if (total <= 0) return "0 de cada 10";
  const tenths = Math.round((parte / total) * 10);
  if (tenths === 0 && parte > 0) return "menos de 1 de cada 10";
  return `${tenths} de cada 10`;
}

export const porHabitante = (valor: number, poblacion: number) =>
  poblacion > 0 ? `${pesos(valor / poblacion)} por habitante` : "sin dato de población";

/** "7 de diciembre de 2026". */
export const fecha = (dia: string) => longDate.format(new Date(`${dia.slice(0, 10)}T12:00:00Z`));

/** "7 dic". */
export const fechaCorta = (dia: string) => shortDate.format(new Date(`${dia.slice(0, 10)}T12:00:00Z`));

/** "1 contrato", "1.338 contratos". */
export const contratos = (n: number) => `${whole.format(n)} ${n === 1 ? "contrato" : "contratos"}`;
