/** Curvas compartidas. `salida` frena suave al llegar; `cortina` acelera y frena como una hoja que se corre. */
export const easeSalida = [0.16, 1, 0.3, 1] as const;
export const easeCortina = [0.77, 0, 0.18, 1] as const;
export const easeEntrada = [0.7, 0, 0.84, 0] as const;

/** Lleva un valor de un rango a otro, recortado a los extremos. */
export function clampMap(value: number, [a, b]: [number, number], [c, d]: [number, number] = [0, 1]) {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)));
  return c + (d - c) * t;
}
