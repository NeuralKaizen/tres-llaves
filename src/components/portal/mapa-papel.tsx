"use client";

// El relieve de la zona de una emergencia como una maqueta de papel, igual que en la portada: cada hoja es una
// franja de altura, con su sombra sobre la de abajo. Encima va un alfiler por municipio con lo que le falta. Se
// dibuja en un canvas del tamaño de su tarjeta y se vuelve a dibujar si la tarjeta cambia de tamaño.

import { contours, type ContourMultiPolygon } from "d3-contour";
import { useEffect, useMemo, useRef, useState } from "react";

import type { EmergenciaId } from "@/lib/datos";
import { COORDENADAS } from "@/lib/datos/coordenadas";

/**
 * El cuadro de relieve de cada emergencia: 1,25 grados centrados en sus municipios, a zoom 9 (unos 300 m por
 * punto). Son los mismos de la maqueta de la portada (`ZONAS` en scripts/maqueta.ts, que guarda las alturas en
 * public/maqueta/zona-<emergencia>.png: altura + 1000 = rojo × 256 + verde).
 */
const ZONAS: Record<EmergenciaId, { lon: number; lat: number }> = {
  "terremoto-2026": { lon: -76.575, lat: 5.005 },
  "mojana-2026": { lon: -74.92, lat: 8.49 },
  "atrato-2025": { lon: -76.88, lat: 6.2 },
};
const LADO = 1.25;
const Z = 9;

const pixelX = (lon: number) => ((lon + 180) / 360) * 256 * 2 ** Z;
const pixelY = (lat: number) => {
  const sin = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * 256 * 2 ** Z;
};

/** Dónde empieza cada hoja. En las tierras bajas, más juntas, para que la Mojana también tenga forma. */
const cortesPara = (max: number) =>
  (max < 600 ? [8, 16, 28, 45, 70, 110, 170, 260, 400] : [40, 120, 250, 450, 700, 1000, 1400, 1900, 2500, 3200]).filter((corte) => corte < max);

/** Del papel gris de abajo al blanco de las cumbres. */
const TINTES: [number, number, number][] = [
  [200, 205, 196],
  [212, 216, 207],
  [224, 227, 220],
  [235, 237, 231],
  [246, 247, 243],
];
function tinte(t: number) {
  const x = Math.min(Math.max(t, 0), 1) * (TINTES.length - 1);
  const i = Math.min(Math.floor(x), TINTES.length - 2);
  const f = x - i;
  return `rgb(${TINTES[i].map((value, k) => Math.round(value + (TINTES[i + 1][k] - value) * f)).join(",")})`;
}

interface Relieve {
  ancho: number;
  alto: number;
  /** La esquina del cuadro en píxeles globales de zoom 9. */
  x0: number;
  y0: number;
  capas: ContourMultiPolygon[];
}

/** Promedia cada punto con sus vecinos, por filas y luego por columnas: las hojas salen grandes, como recortadas a mano. */
function suavizar(alturas: Float64Array, ancho: number, alto: number, radio: number) {
  const tmp = new Float64Array(alturas.length);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      let suma = 0;
      let cuenta = 0;
      for (let d = -radio; d <= radio; d++) {
        const xx = x + d;
        if (xx >= 0 && xx < ancho) {
          suma += alturas[y * ancho + xx];
          cuenta++;
        }
      }
      tmp[y * ancho + x] = suma / cuenta;
    }
  }
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      let suma = 0;
      let cuenta = 0;
      for (let d = -radio; d <= radio; d++) {
        const yy = y + d;
        if (yy >= 0 && yy < alto) {
          suma += tmp[yy * ancho + x];
          cuenta++;
        }
      }
      alturas[y * ancho + x] = suma / cuenta;
    }
  }
}

const cargados = new Map<EmergenciaId, Promise<Relieve>>();

function cargar(emergencia: EmergenciaId): Promise<Relieve> {
  const hecho = cargados.get(emergencia);
  if (hecho) return hecho;
  const centro = ZONAS[emergencia];
  const promesa = (async () => {
    const img = new Image();
    img.src = `/maqueta/zona-${emergencia}.png`;
    await img.decode();
    const lienzo = document.createElement("canvas");
    lienzo.width = img.width;
    lienzo.height = img.height;
    const ctx = lienzo.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Sin canvas");
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, img.width, img.height);
    const alturas = new Float64Array(img.width * img.height);
    let max = 0;
    for (let i = 0; i < alturas.length; i++) {
      alturas[i] = Math.max(0, data[i * 4] * 256 + data[i * 4 + 1] - 1000);
      if (alturas[i] > max) max = alturas[i];
    }
    for (let pasada = 0; pasada < 3; pasada++) suavizar(alturas, img.width, img.height, 2);
    return {
      ancho: img.width,
      alto: img.height,
      x0: Math.floor(pixelX(centro.lon - LADO / 2)),
      y0: Math.floor(pixelY(centro.lat + LADO / 2)),
      capas: contours().size([img.width, img.height]).smooth(true).thresholds(cortesPara(max))(Array.from(alturas)),
    };
  })();
  cargados.set(emergencia, promesa);
  promesa.catch(() => cargados.delete(emergencia));
  return promesa;
}

export interface Alfiler {
  /** El id del municipio, para buscar su lugar en COORDENADAS. */
  id: string;
  name: string;
  /** Lo que dice debajo del nombre: "Falta el 20 %". */
  texto: string;
  tone: "alerta" | "ok";
}

interface Encuadre {
  escala: number;
  cx: number;
  cy: number;
}

/** Los municipios caben con aire para sus etiquetas, y el papel cubre toda la tarjeta, sin bordes. */
function encuadrar(relieve: Relieve, puntos: { x: number; y: number }[], ancho: number, alto: number): Encuadre {
  const xs = puntos.map((punto) => punto.x);
  const ys = puntos.map((punto) => punto.y);
  const spanX = Math.max(Math.max(...xs) - Math.min(...xs), 40);
  const spanY = Math.max(Math.max(...ys) - Math.min(...ys), 40);
  const escala = Math.max(Math.min((ancho * 0.64) / spanX, (alto * 0.62) / spanY), (ancho / relieve.ancho) * 1.02, (alto / relieve.alto) * 1.02);
  const medio = (values: number[]) => (Math.max(...values) + Math.min(...values)) / 2;
  const limitar = (value: number, lado: number, total: number) => Math.min(Math.max(value, lado / (2 * escala)), total - lado / (2 * escala));
  return {
    escala,
    cx: puntos.length ? limitar(medio(xs), ancho, relieve.ancho) : relieve.ancho / 2,
    cy: puntos.length ? limitar(medio(ys), alto, relieve.alto) : relieve.alto / 2,
  };
}

function dibujar(lienzo: HTMLCanvasElement, relieve: Relieve, encuadre: Encuadre, ancho: number, alto: number) {
  const dpr = window.devicePixelRatio || 1;
  lienzo.width = Math.round(ancho * dpr);
  lienzo.height = Math.round(alto * dpr);
  const ctx = lienzo.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { escala, cx, cy } = encuadre;
  const aPantalla = (x: number, y: number): [number, number] => [ancho / 2 + (x - cx) * escala, alto / 2 + (y - cy) * escala];
  ctx.fillStyle = tinte(0);
  ctx.fillRect(0, 0, ancho, alto);
  const total = relieve.capas.length;
  relieve.capas.forEach((capa, i) => {
    // Cada hoja se levanta un poco sobre la anterior y le echa sombra hacia el suroriente
    const alza = (i + 1) * 1.1;
    const path = new Path2D();
    for (const poligono of capa.coordinates) {
      for (const anillo of poligono) {
        anillo.forEach(([x, y], k) => {
          const [a, b] = aPantalla(x, y);
          if (k) path.lineTo(a, b - alza);
          else path.moveTo(a, b - alza);
        });
        path.closePath();
      }
    }
    ctx.save();
    ctx.shadowColor = "rgba(23, 33, 31, 0.26)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = 1.5;
    ctx.shadowOffsetY = 2.5;
    ctx.fillStyle = tinte((i + 1) / total);
    ctx.fill(path, "evenodd");
    ctx.restore();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
    ctx.lineWidth = 0.6;
    ctx.stroke(path);
  });
}

/** La maqueta de papel de una emergencia, con sus alfileres. `activo` resalta uno, por ejemplo al pasar por su fila. */
export function MapaPapel({ emergencia, alfileres, activo, className = "" }: { emergencia: EmergenciaId; alfileres: Alfiler[]; activo?: string; className?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [tam, setTam] = useState<{ ancho: number; alto: number } | null>(null);
  // El relieve guarda de qué emergencia es: al cambiar de emergencia no se dibuja el viejo con los alfileres nuevos
  const [cargado, setCargado] = useState<{ emergencia: EmergenciaId; relieve: Relieve } | null>(null);
  const actual = cargado?.emergencia === emergencia ? cargado.relieve : null;

  useEffect(() => {
    let vivo = true;
    cargar(emergencia).then(
      (relieve) => {
        if (vivo) setCargado({ emergencia, relieve });
      },
      () => undefined,
    );
    return () => {
      vivo = false;
    };
  }, [emergencia]);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setTam((antes) => (antes && Math.abs(antes.ancho - width) < 1 && Math.abs(antes.alto - height) < 1 ? antes : { ancho: width, alto: height }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const puntos = useMemo(
    () =>
      actual
        ? alfileres.flatMap((alfiler) => {
            const coordenada = COORDENADAS[alfiler.id];
            return coordenada ? [{ alfiler, x: pixelX(coordenada.lng) - actual.x0, y: pixelY(coordenada.lat) - actual.y0 }] : [];
          })
        : [],
    [actual, alfileres],
  );
  const encuadre = useMemo(() => (actual && tam ? encuadrar(actual, puntos, tam.ancho, tam.alto) : null), [actual, puntos, tam]);

  useEffect(() => {
    if (actual && tam && encuadre && lienzo.current) dibujar(lienzo.current, actual, encuadre, tam.ancho, tam.alto);
  }, [actual, tam, encuadre]);

  return (
    <div ref={caja} className={`relative overflow-hidden bg-[rgb(200,205,196)] ${className}`} aria-hidden>
      <canvas ref={lienzo} className={`absolute inset-0 size-full transition-opacity duration-700 ${actual ? "opacity-100" : "opacity-0"}`} />
      {tam && encuadre
        ? puntos.map(({ alfiler, x, y }) => {
            const left = tam.ancho / 2 + (x - encuadre.cx) * encuadre.escala;
            const top = tam.alto / 2 + (y - encuadre.cy) * encuadre.escala;
            const izquierda = left > tam.ancho * 0.55;
            const abajo = top < 90;
            const resaltado = activo === alfiler.id;
            // En una tarjeta angosta las etiquetas se montarían: queda solo la del alfiler resaltado
            const etiqueta = tam.ancho >= 400 || resaltado;
            return (
              <div key={alfiler.id} className="absolute" style={{ left, top }}>
                <span
                  className={`absolute -top-[7px] -left-[7px] block size-3.5 rounded-full ring-[3px] ring-white shadow-[0_4px_10px_rgba(23,33,31,0.3)] transition-transform duration-300 ${
                    alfiler.tone === "alerta" ? "bg-alerta" : "bg-bosque-700"
                  } ${resaltado ? "scale-125" : ""}`}
                >
                  {alfiler.tone === "alerta" ? <span className="absolute -inset-1.5 rounded-full border-2 border-alerta opacity-0 motion-safe:animate-latido" /> : null}
                </span>
                {etiqueta ? (
                <span
                  className={`absolute rounded-xl px-2.5 py-1.5 text-[13px] leading-tight whitespace-nowrap shadow-[0_10px_24px_-14px_rgba(23,33,31,0.5)] backdrop-blur-md transition-colors duration-300 ${
                    resaltado ? "bg-tinta text-white" : "bg-white/88 text-tinta"
                  } ${izquierda ? "right-3.5" : "left-3.5"} ${abajo ? "top-3" : "bottom-3"}`}
                >
                  <span className="block font-semibold">{alfiler.name}</span>
                  <span className={`text-[12.5px] ${resaltado ? "text-white/75" : alfiler.tone === "alerta" ? "text-alerta" : "text-bosque-700"}`}>{alfiler.texto}</span>
                </span>
                ) : null}
              </div>
            );
          })
        : null}
      <span className="absolute right-3.5 bottom-2.5 text-[10.5px] text-niebla/80">Relieve: Terrain Tiles de Mapzen en AWS</span>
    </div>
  );
}
