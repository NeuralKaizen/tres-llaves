/*
 * El guion de la maqueta de papel: qué pasa en cada tramo del scroll, en píxeles. Lo leen la sección (los textos, la
 * ficha y los botones) y la maqueta (la cámara, las capas y los alfileres), así que los dos van siempre al mismo paso.
 *
 * Los encuadres se numeran así: 0 es el país entero y 1, 2, 3… son las emergencias en orden.
 */

/** Las capas de papel suben una por una y la cámara se inclina. */
export const CAPAS = 620;
/** Caen los alfileres, uno por emergencia. */
export const ALFILERES = 340;
/** El vuelo de un encuadre al siguiente. */
export const VUELO = 520;
/** Quieto en cada emergencia, con su ficha abierta. */
export const LECTURA = 480;
/** Quieto en el país al final, antes de soltar la hoja. */
export const FIN = 280;

const clamp01 = (valor: number) => Math.min(Math.max(valor, 0), 1);

/** Todo el scroll que ocupa la maqueta con `n` emergencias: el recorrido y la vuelta al país. */
export const largo = (n: number) => CAPAS + ALFILERES + n * (VUELO + LECTURA) + VUELO + FIN;

/** Dónde queda la lectura de la emergencia `i` (desde 0): ahí lleva un clic en su alfiler. */
export const paradaEn = (i: number) => CAPAS + ALFILERES + i * (VUELO + LECTURA) + VUELO + LECTURA * 0.4;

/** El país con todo puesto, antes de empezar el recorrido: ahí arranca la versión sin hoja fija. */
export const INICIO_RECORRIDO = CAPAS + ALFILERES;

export interface Momento {
  /** De 0 a 1: cuánto han subido las capas. */
  capas: number;
  /** De 0 a 1: cuánto han caído los alfileres. */
  alfileres: number;
  /** El vuelo en curso, de un encuadre a otro. Quieto en un encuadre, `desde` y `hasta` son iguales o `vuelo` es 1. */
  desde: number;
  hasta: number;
  vuelo: number;
  /** De 0 a 1: cuánto se está mirando el país entero (1) o una emergencia (0). */
  pais: number;
  /** La emergencia que se está mostrando (desde 0), o -1 en el país. Cambia a mitad de vuelo. */
  parada: number;
}

export function momento(px: number, n: number): Momento {
  const capas = clamp01(px / CAPAS);
  const alfileres = clamp01((px - CAPAS) / ALFILERES);
  const recorrido = px - CAPAS - ALFILERES;
  if (recorrido <= 0) return { capas, alfileres, desde: 0, hasta: 0, vuelo: 0, pais: 1, parada: -1 };

  const tramo = VUELO + LECTURA;
  const k = Math.min(Math.floor(recorrido / tramo), n);
  const vuelo = clamp01((recorrido - k * tramo) / VUELO);
  const desde = k;
  const hasta = k + 1 > n ? 0 : k + 1;
  const llega = vuelo > 0.5 ? hasta : desde;
  // Cuánto se ve el país entero: se va al salir de él y vuelve al llegar
  const pais = desde === 0 ? 1 - clamp01(vuelo / 0.35) : hasta === 0 ? clamp01((vuelo - 0.65) / 0.35) : 0;
  return { capas, alfileres, desde, hasta, vuelo, pais, parada: llega - 1 };
}

/** De 0 a 1: cuánto ha caído el alfiler de la emergencia `i` (desde 0). Caen uno tras otro. */
export const caida = (m: Momento, i: number) => clamp01((m.alfileres - i * 0.22) / 0.5);

/** De 0 a 1: cuánto se ve el índice bajo el título. Llega con la hoja y se va con el título al salir hacia una parada. */
export const indice = (m: Momento) => m.pais;

/** De 0 a 1: cuánto se ha llenado la fila de la emergencia `i` en el índice. Su punto y su barra se llenan al caer su alfiler. */
export const relleno = (m: Momento, i: number) => clamp01((caida(m, i) - 0.6) / 0.4);

/** De 0 a 1: cuánto se ve la fila de botones de abajo. Solo en las paradas: en el país hace de menú el índice. */
export const botones = (m: Momento) => 1 - m.pais;

/** De 0 a 1: cuánto está levantada la pieza de la emergencia `i` (desde 0). */
export function alzada(m: Momento, i: number) {
  const encuadre = i + 1;
  if (m.hasta === encuadre && m.desde !== encuadre) return clamp01((m.vuelo - 0.4) / 0.6);
  if (m.desde === encuadre && m.hasta !== encuadre) return 1 - clamp01(m.vuelo / 0.5);
  return 0;
}

/** El color de la mesa: el fondo de la sección y el piso de la maqueta tienen que ser el mismo. */
export const MESA = "#e6e4dd";
