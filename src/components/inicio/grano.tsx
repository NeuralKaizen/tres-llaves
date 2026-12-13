"use client";

import { useMotionValueEvent, type MotionValue } from "motion/react";
import { useEffect, useRef } from "react";

/** Lado de cada grano, en píxeles de pantalla. */
const GRANO = 2;
/** Qué tanto pesa el azar frente a la altura: más alto, más ancha la franja de grano que sube. */
const MEZCLA = 0.2;

interface Lienzo {
  ctx: CanvasRenderingContext2D;
  image: ImageData;
  pixels: Uint32Array;
  /** Umbral de cada grano: mezcla de su altura (abajo primero) y ruido. */
  umbral: Float32Array;
}

/**
 * Un color sólido que se deshace en grano. Cada grano de 2 px tiene un umbral que mezcla su altura con ruido; cuando
 * `progress` lo pasa, ese grano se vuelve transparente. Con 0 cubre todo; con 1 no queda nada. Sube de abajo hacia
 * arriba con un borde punteado, y lo de debajo aparece por los huecos.
 */
export function Grano({ progress, color, onReady }: { progress: MotionValue<number>; color: string; onReady?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const lienzo = useRef<Lienzo | null>(null);
  const drawn = useRef(-1);

  const draw = (value: number) => {
    const current = lienzo.current;
    if (!current) return;
    const p = Math.min(Math.max(value, 0), 1);
    if (p === drawn.current) return;
    drawn.current = p;
    const { ctx, image, pixels, umbral } = current;
    const solido = packColor(color);
    for (let index = 0; index < umbral.length; index++) pixels[index] = umbral[index] < p ? 0 : solido;
    ctx.putImageData(image, 0, 0);
  };

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const build = () => {
      const width = Math.max(Math.ceil(node.clientWidth / GRANO), 1);
      const height = Math.max(Math.ceil(node.clientHeight / GRANO), 1);
      node.width = width;
      node.height = height;
      const ctx = node.getContext("2d");
      if (!ctx) return;
      const image = ctx.createImageData(width, height);
      lienzo.current = { ctx, image, pixels: new Uint32Array(image.data.buffer), umbral: umbrales(width, height) };
      drawn.current = -1;
      draw(progress.get());
    };
    build();
    onReady?.();
    const observer = new ResizeObserver(build);
    observer.observe(node);
    return () => observer.disconnect();
    // Se arma una vez por tamaño; el progreso se lee al dibujar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useMotionValueEvent(progress, "change", draw);

  return <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full [image-rendering:pixelated]" />;
}

/** El umbral de cada grano: abajo primero, con ruido fino y un poco de ruido grueso para que no salga parejo. */
function umbrales(width: number, height: number) {
  const random = semilla(7);
  const paso = 14;
  const gruesoW = Math.ceil(width / paso) + 2;
  const gruesoH = Math.ceil(height / paso) + 2;
  const grueso = Float32Array.from({ length: gruesoW * gruesoH }, () => random());
  const umbral = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const altura = 1 - y / Math.max(height - 1, 1);
    const gy = y / paso;
    const y0 = Math.floor(gy);
    const fy = gy - y0;
    for (let x = 0; x < width; x++) {
      const gx = x / paso;
      const x0 = Math.floor(gx);
      const fx = gx - x0;
      const a = grueso[y0 * gruesoW + x0];
      const b = grueso[y0 * gruesoW + x0 + 1];
      const c = grueso[(y0 + 1) * gruesoW + x0];
      const d = grueso[(y0 + 1) * gruesoW + x0 + 1];
      const suave = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
      const ruido = random() * 0.72 + suave * 0.28;
      umbral[y * width + x] = altura * (1 - MEZCLA) + ruido * MEZCLA;
    }
  }
  return umbral;
}

/** Azar repetible, para que el grano sea el mismo cada vez que se arma. */
function semilla(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** #rrggbb como un píxel RGBA en el orden de memoria del lienzo. */
function packColor(hex: string) {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}
