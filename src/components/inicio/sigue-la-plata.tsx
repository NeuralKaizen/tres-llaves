"use client";

import { useLenis } from "lenis/react";
import { ArrowUpRight, X } from "lucide-react";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { reasonOf } from "@/components/emergencia/pago-frenado";
import { usePinned } from "@/components/motion/pinned";
import { CountUp } from "@/components/motion/reveal";
import { useDemo } from "@/lib/demo";
import { dateTiny, money, number, percent, RUBRO_NAMES, type KeyId } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { container } from "@/lib/ui";
import { vistaOf, type Pago, type Vista } from "@/lib/vista";

const EMERGENCIA = "terremoto-2026";
/** Cuánto vale un cuadro, en millones. */
const UNIDAD = 10;
/** Scroll de una parada a la siguiente, y el que queda al final antes de soltar la hoja. */
const TRAMO = 760;
const FIN = 360;
/** Lo que ocupan los nombres debajo de las columnas y la cifra encima de la más alta. */
const PIE = 66;
const TECHO = 46;
const SEPARA = 30;
/** Lo que se reserva a la derecha de la caja para nombrar a cada actor. */
const ANOTA = 250;
/** El margen de la izquierda donde van las cifras de las líneas de referencia. */
const MARGEN_GUIAS = 64;

/* ---------- Colores ---------- */

/** r, g, b, a y cuánto de vacío tiene (0 lleno, 1 solo el borde). */
type Color = [number, number, number, number, number];

const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/** Un tinte del verde de la marca por actor, del más claro (el que más pone) al más hondo. */
const TINTES = ["#f4f4f1", "#bfe0d6", "#86bfb0", "#5a9c8d", "#3d7d70", "#2c6157"];
const tinte = (index: number) => TINTES[Math.min(index, TINTES.length - 1)];

type Fase = "girado" | "espera" | "frenado";

const FASES: Record<Fase, { label: string; hex: string; ink: string }> = {
  girado: { label: "Girado", hex: "#9fdcc6", ink: "text-bosque-700" },
  espera: { label: "Por girar", hex: "#f2b544", ink: "text-maiz-800" },
  frenado: { label: "Frenado", hex: "#f08a7e", ink: "text-alerta" },
};
const SIN_ASIGNAR = "sin-asignar";

/* ---------- Los cuadros ---------- */

interface Cuadro {
  /** Índice del actor que ejecuta esta plata: decide su tinte. */
  actor: number;
  pago?: Pago;
  fase?: Fase;
  /** Para los cuadros de saldo: cuánto le queda al actor. */
  saldo?: number;
}

interface Grupo {
  key: string;
  label: string;
  value: number;
}

/** Una parada del recorrido: cómo se agrupan los cuadros y de qué color va cada uno. */
interface Parada {
  id: string;
  grupos: Grupo[];
  grupoDe: (cuadro: Cuadro) => string;
  colorDe: (cuadro: Cuadro) => Color;
}

const faseDe = (pago: Pago): Fase => (pago.phase === "pagada" ? "girado" : pago.phase === "frenada" ? "frenado" : "espera");

interface Actor {
  id: string;
  name: string;
  manages: number;
  balance: number;
}

interface Datos {
  view: Vista;
  actores: Actor[];
  cuadros: Cuadro[];
  paradas: Parada[];
  sumas: Record<Fase, number>;
  asignado: number;
  saldo: number;
}

function datosDe(view: Vista): Datos {
  const actores: Actor[] = view.actores
    .filter((item) => item.manages > 0)
    .sort((a, b) => b.manages - a.manages)
    .map((item) => ({ id: item.actor.id, name: item.actor.name, manages: item.manages, balance: item.balance }));
  const indice = new Map(actores.map((actor, index) => [actor.id, index]));
  const pagos = view.pagos.filter((pago) => !pago.rejected);

  const cuadros: Cuadro[] = [];
  const cuadrosDe = (pago: Pago, actor: number) => {
    const n = Math.max(1, Math.round(pago.entrega.amount / UNIDAD));
    for (let i = 0; i < n; i++) cuadros.push({ actor, pago, fase: faseDe(pago) });
  };
  actores.forEach((actor, index) => {
    for (const pago of pagos.filter((item) => item.asignacion.buyer === actor.id)) cuadrosDe(pago, index);
    const n = Math.round(Math.max(actor.balance, 0) / UNIDAD);
    for (let i = 0; i < n; i++) cuadros.push({ actor: index, saldo: actor.balance });
  });
  // Pagos de alguien que no maneja plata (no debería pasar): van al final, con el tinte más hondo
  for (const pago of pagos.filter((item) => !indice.has(item.asignacion.buyer))) cuadrosDe(pago, actores.length);

  const sumas: Record<Fase, number> = { girado: 0, espera: 0, frenado: 0 };
  for (const pago of pagos) sumas[faseDe(pago)] += pago.entrega.amount;
  const asignado = sumas.girado + sumas.espera + sumas.frenado;
  const saldo = actores.reduce((total, actor) => total + Math.max(actor.balance, 0), 0);
  const sinAsignar: Grupo = { key: SIN_ASIGNAR, label: "Sin asignar", value: saldo };

  const porActor = (cuadro: Cuadro): Color => [...rgb(tinte(cuadro.actor)), 1, cuadro.saldo !== undefined ? 1 : 0];
  const agrupar = (of: (pago: Pago) => { key: string; label: string }) => {
    const grupos = new Map<string, Grupo>();
    for (const pago of pagos) {
      const { key, label } = of(pago);
      const grupo = grupos.get(key) ?? { key, label, value: 0 };
      grupo.value += pago.entrega.amount;
      grupos.set(key, grupo);
    }
    return [...[...grupos.values()].sort((a, b) => b.value - a.value), sinAsignar];
  };

  const paradas: Parada[] = [
    {
      id: "caja",
      grupos: [{ key: "caja", label: "", value: view.totales.comprometido }],
      grupoDe: () => "caja",
      colorDe: (cuadro) => [...rgb(tinte(cuadro.actor)), 1, 0],
    },
    {
      id: "compra",
      grupos: actores.map((actor) => ({ key: actor.id, label: actor.name, value: actor.manages })),
      grupoDe: (cuadro) => actores[cuadro.actor]?.id ?? SIN_ASIGNAR,
      colorDe: porActor,
    },
    {
      id: "rubro",
      grupos: agrupar((pago) => ({ key: pago.asignacion.rubro, label: RUBRO_NAMES[pago.asignacion.rubro] })),
      grupoDe: (cuadro) => cuadro.pago?.asignacion.rubro ?? SIN_ASIGNAR,
      colorDe: porActor,
    },
    {
      id: "municipio",
      grupos: agrupar((pago) => ({ key: pago.asignacion.municipio, label: pago.municipio?.name ?? pago.asignacion.municipio })),
      grupoDe: (cuadro) => cuadro.pago?.asignacion.municipio ?? SIN_ASIGNAR,
      colorDe: porActor,
    },
    {
      id: "estado",
      grupos: [
        { key: "girado", label: FASES.girado.label, value: sumas.girado },
        { key: "espera", label: FASES.espera.label, value: sumas.espera },
        { key: "frenado", label: FASES.frenado.label, value: sumas.frenado },
        sinAsignar,
      ],
      grupoDe: (cuadro) => cuadro.fase ?? SIN_ASIGNAR,
      colorDe: (cuadro) => (cuadro.fase ? [...rgb(FASES[cuadro.fase].hex), 1, 0] : [255, 255, 255, 0.32, 1]),
    },
  ];
  return { view, actores, cuadros, paradas, sumas, asignado, saldo };
}

/* ---------- Dónde va cada cuadro en cada parada ---------- */

interface Rotulo {
  key: string;
  label: string;
  value: number;
  x: number;
  ancho: number;
  /** Dónde empieza la columna por arriba. */
  top: number;
}

interface Banda {
  key: string;
  label: string;
  value: number;
  color: string;
  /** El centro de su franja en la caja, y dónde queda su nombre (separado de los demás). */
  y: number;
  yLabel: number;
}

interface Disposicion {
  /** El lado de la celda en cada parada: cuantos menos grupos, más grandes los cuadros. */
  celdas: number[];
  /** x e y de cada cuadro, parada por parada. */
  pos: Float32Array[];
  rotulos: Rotulo[][];
  /** Líneas de referencia detrás de las columnas, parada por parada. */
  guias: { y: number; label: string }[][];
  /** Los actores nombrados al lado de la caja; vacío si no hay espacio. */
  bandas: Banda[];
  /** El borde derecho de la caja. */
  bordeCaja: number;
  base: number;
  /** Dónde empiezan las columnas: a la izquierda quedan las cifras de las líneas. */
  margen: number;
}

function cuentaPorGrupo(datos: Datos, parada: Parada) {
  const cuenta = new Map(parada.grupos.map((grupo) => [grupo.key, 0]));
  for (const cuadro of datos.cuadros) {
    const key = parada.grupoDe(cuadro);
    cuenta.set(key, (cuenta.get(key) ?? 0) + 1);
  }
  return parada.grupos.map((grupo) => cuenta.get(grupo.key) ?? 0);
}

/** Columnas de cada grupo con esa celda. La caja va en un bloque casi cuadrado, no en una franja. */
function columnasPara(ancho: number, grupos: number, celda: number, total: number) {
  if (grupos === 1) return Math.max(1, Math.min(Math.floor(ancho / celda), Math.ceil(Math.sqrt(total * 1.2))));
  return Math.max(1, Math.floor((ancho - (grupos - 1) * SEPARA) / (grupos * celda)));
}

const PASOS_GUIA = [250, 500, 1000, 2000, 2500, 5000, 10000];

function disponer(datos: Datos, ancho: number, alto: number): Disposicion {
  const altoUtil = alto - PIE;
  const n = datos.cuadros.length;
  const conBandas = ancho >= 640;
  const anchoCaja = conBandas ? ancho - ANOTA : ancho;
  const celdas: number[] = [];
  const pos: Float32Array[] = [];
  const rotulos: Rotulo[][] = [];
  const guias: Disposicion["guias"] = [];
  let bandas: Banda[] = [];
  let bordeCaja = 0;

  datos.paradas.forEach((parada) => {
    const cuentas = cuentaPorGrupo(datos, parada);
    const grupos = parada.grupos.length;
    const caja = grupos === 1;
    const margen = caja || !conBandas ? 0 : MARGEN_GUIAS;
    const anchoParada = caja ? anchoCaja : ancho - margen;
    const altoParada = caja ? alto - 24 : altoUtil - TECHO;
    // La celda más grande con la que esta parada cabe, sin pasar de 22 px
    let celda = 22;
    for (; celda > 3; celda -= 0.25) {
      const cols = columnasPara(anchoParada, grupos, celda, n);
      if (Math.ceil(Math.max(...cuentas, 1) / cols) * celda <= altoParada) break;
    }
    const cols = columnasPara(anchoParada, grupos, celda, n);
    const anchoGrupo = cols * celda;
    const total = grupos * anchoGrupo + (grupos - 1) * SEPARA;
    // La caja y sus nombres van centrados juntos; las columnas se paran todas sobre la misma línea
    const x0 = caja ? (ancho - total - (conBandas ? ANOTA : 0)) / 2 : margen + (anchoParada - total) / 2;
    const piso = caja ? (alto + Math.ceil(n / cols) * celda) / 2 : altoUtil;
    const indice = new Map(parada.grupos.map((grupo, index) => [grupo.key, index]));
    const llenos = new Array<number>(grupos).fill(0);
    const arr = new Float32Array(n * 2);
    // Dentro de cada grupo: primero lo asignado, por actor y por pago; el saldo arriba
    const orden = datos.cuadros
      .map((cuadro, index) => index)
      .sort((a, b) => {
        const ca = datos.cuadros[a];
        const cb = datos.cuadros[b];
        const sa = ca.saldo !== undefined ? 1 : 0;
        const sb = cb.saldo !== undefined ? 1 : 0;
        if (!caja && sa !== sb) return sa - sb;
        return ca.actor - cb.actor || (ca.pago?.entrega.id ?? "").localeCompare(cb.pago?.entrega.id ?? "") || a - b;
      });
    for (const index of orden) {
      const g = indice.get(parada.grupoDe(datos.cuadros[index])) ?? grupos - 1;
      const k = llenos[g]++;
      arr[index * 2] = x0 + g * (anchoGrupo + SEPARA) + (k % cols) * celda;
      arr[index * 2 + 1] = piso - (Math.floor(k / cols) + 1) * celda;
    }
    celdas.push(celda);
    pos.push(arr);
    rotulos.push(
      parada.grupos.map((grupo, g) => ({
        ...grupo,
        x: x0 + g * (anchoGrupo + SEPARA),
        ancho: anchoGrupo,
        top: piso - Math.ceil(cuentas[g] / cols) * celda,
      })),
    );

    if (caja) {
      bordeCaja = x0 + anchoGrupo;
      if (conBandas) {
        // Cada actor ocupa franjas seguidas, de abajo hacia arriba: su nombre va a la altura de su franja
        let inicio = 0;
        let previo = Infinity;
        bandas = datos.actores.map((actor, index) => {
          const cuantos = datos.cuadros.filter((cuadro) => cuadro.actor === index).length;
          const abajo = Math.floor(inicio / cols);
          const arriba = Math.floor(Math.max(inicio + cuantos - 1, inicio) / cols);
          inicio += cuantos;
          const y = piso - ((abajo + arriba) / 2 + 0.5) * celda;
          const yLabel = Math.min(y, previo - 46);
          previo = yLabel;
          return { key: actor.id, label: actor.name, value: actor.manages, color: tinte(index), y, yLabel };
        });
        // Si los nombres de arriba se salen, se acomodan de arriba hacia abajo
        if (bandas.some((banda) => banda.yLabel < 16)) {
          let techo = 16 - 46;
          for (let i = bandas.length - 1; i >= 0; i--) {
            bandas[i].yLabel = Math.max(bandas[i].y, techo + 46);
            techo = bandas[i].yLabel;
          }
        }
      }
      guias.push([]);
    } else {
      // Líneas cada tanto: una fila de la columna vale `cols` cuadros
      const porFila = cols * UNIDAD;
      const maximo = (Math.max(...cuentas) / cols) * porFila;
      const paso = PASOS_GUIA.find((item) => maximo / item <= 4) ?? 10000;
      const lineas = [];
      for (let value = paso; value < maximo * 0.97; value += paso) lineas.push({ y: piso - (value / porFila) * celda, label: money(value) });
      guias.push(lineas);
    }
  });
  return { celdas, pos, rotulos, guias, bandas, bordeCaja, base: altoUtil, margen: conBandas ? MARGEN_GUIAS : 0 };
}

/* ---------- El movimiento ---------- */

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
const suave = (value: number) => (value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2);
/** Cada tramo empieza quieto en su parada y luego los cuadros viajan a la siguiente. */
const viaje = (u: number) => clamp01((u - 0.22) / 0.78);

function paradaEn(t: number, total: number) {
  const k = Math.min(Math.floor(t), total - 2);
  return viaje(t - k) > 0.5 ? k + 1 : k;
}

/*
 * A dónde se fue la plata del terremoto. Toda la caja en cuadros de unos $10 M, cada uno atado a un pago real o al
 * saldo de quien la ejecuta. La hoja se queda fija y, al bajar, los cuadros se reordenan: quién puso la plata, quién
 * la compra, en qué, dónde llega y cómo va (girado, por girar, frenado). Pasar sobre un cuadro muestra el rastro de
 * su folio; tocarlo abre el pago. Sin hoja fija (celular o movimiento reducido) las paradas se eligen con botones.
 */
export function SigueLaPlata() {
  const demo = useDemo();
  const datos = useMemo(() => datosDe(vistaOf(EMERGENCIA, demo)), [demo]);
  const pinned = usePinned();
  const reduce = useReducedMotion();
  const lenis = useLenis();
  const router = useRouter();

  const hoja = useRef<HTMLElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const visible = useInView(hoja, { margin: "20% 0px 20% 0px" });
  const [tamano, setTamano] = useState({ ancho: 0, alto: 0 });
  const [activa, setActiva] = useState(0);
  const [encima, setEncima] = useState<{ index: number; x: number; y: number } | null>(null);

  const ultima = datos.paradas.length - 1;
  const { scrollYProgress: llegadaScroll } = useScroll({ target: hoja, offset: ["start end", "start start"] });
  const { scrollYProgress } = useScroll({ target: hoja, offset: ["start start", "end end"] });
  const tScroll = useTransform(scrollYProgress, (value) => Math.min((value * (ultima * TRAMO + FIN)) / TRAMO, ultima));
  const tBotones = useMotionValue(0);
  const t = pinned ? tScroll : tBotones;
  const progresoScroll = useTransform(tScroll, (value) => value / ultima);
  const radio = useTransform(llegadaScroll, [0.85, 1], [44, 0]);
  useMotionValueEvent(t, "change", (value) => setActiva(paradaEn(value, datos.paradas.length)));
  // Al pasar de hoja fija a botones (o al revés) cambia quién mueve los cuadros: la parada se toma del nuevo
  const [motor, setMotor] = useState(t);
  if (motor !== t) {
    setMotor(t);
    setActiva(paradaEn(t.get(), datos.paradas.length));
  }

  const disposicion = useMemo(() => (tamano.ancho > 0 ? disponer(datos, tamano.ancho, tamano.alto) : null), [datos, tamano]);

  // El lienzo mide lo que le deja la hoja
  useEffect(() => {
    const node = marco.current;
    if (!node) return;
    const medir = () => setTamano({ ancho: node.clientWidth, alto: node.clientHeight });
    medir();
    const observer = new ResizeObserver(medir);
    observer.observe(node);
    return () => observer.disconnect();
  }, [pinned]);

  // Pintar: un cuadro por cada $10 M, en la posición que le toca según el scroll
  const encimaRef = useRef(encima);
  useEffect(() => {
    encimaRef.current = encima;
  }, [encima]);
  useEffect(() => {
    const canvas = lienzo.current;
    if (!canvas || !disposicion || !visible) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(tamano.ancho * dpr);
    canvas.height = Math.round(tamano.alto * dpr);
    const { celdas, pos } = disposicion;
    const ladoDe = (celda: number) => celda - Math.max(1.2, celda * 0.2);
    const n = datos.cuadros.length;
    const colores = datos.paradas.map((parada) => datos.cuadros.map((cuadro) => parada.colorDe(cuadro)));
    // Cada cuadro sale en su turno, según dónde queda en la parada siguiente: la plata fluye en vez de saltar
    const turnos = pos.map((arr) => {
      const orden = Array.from({ length: n }, (_, i) => i).sort((a, b) => arr[a * 2] - arr[b * 2] || arr[b * 2 + 1] - arr[a * 2 + 1]);
      const turno = new Float32Array(n);
      orden.forEach((i, rank) => (turno[i] = rank / n));
      return turno;
    });
    let frame = 0;

    const pintar = (now: number) => {
      const valor = t.get();
      const k = Math.min(Math.floor(valor), datos.paradas.length - 2);
      const u = viaje(valor - k);
      const desde = pos[k];
      const hasta = pos[k + 1];
      const cDesde = colores[k];
      const cHasta = colores[k + 1];
      const turno = turnos[k + 1];
      const ladoDesde = ladoDe(celdas[k]);
      const ladoHasta = ladoDe(celdas[k + 1]);
      const hover = encimaRef.current ? datos.cuadros[encimaRef.current.index] : null;
      const latido = 0.68 + 0.32 * Math.sin(now / 420);
      const enEstado = paradaEn(valor, datos.paradas.length) === ultima;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, tamano.ancho, tamano.alto);
      for (let i = 0; i < n; i++) {
        const e = suave(clamp01((u - turno[i] * 0.45) / 0.55));
        const lado = ladoDesde + (ladoHasta - ladoDesde) * e;
        const alza = Math.sin(Math.PI * e) * (18 + (i % 9) * 5);
        const x = desde[i * 2] + (hasta[i * 2] - desde[i * 2]) * e;
        const y = desde[i * 2 + 1] + (hasta[i * 2 + 1] - desde[i * 2 + 1]) * e - alza;
        const a = cDesde[i];
        const b = cHasta[i];
        const r = a[0] + (b[0] - a[0]) * e;
        const g = a[1] + (b[1] - a[1]) * e;
        const bl = a[2] + (b[2] - a[2]) * e;
        let alpha = a[3] + (b[3] - a[3]) * e;
        const vacio = a[4] + (b[4] - a[4]) * e;
        const cuadro = datos.cuadros[i];
        if (enEstado && cuadro.fase === "frenado") alpha *= latido;
        if (hover && (hover.pago ? cuadro.pago?.entrega.id !== hover.pago.entrega.id : cuadro.saldo === undefined || cuadro.actor !== hover.actor)) alpha *= 0.22;
        const radio = Math.min(2.2, lado * 0.22);
        if (vacio < 1) {
          ctx.beginPath();
          ctx.roundRect(x, y, lado, lado, radio);
          ctx.fillStyle = `rgba(${r | 0},${g | 0},${bl | 0},${alpha * (1 - vacio)})`;
          ctx.fill();
        }
        if (vacio > 0) {
          ctx.strokeStyle = `rgba(${r | 0},${g | 0},${bl | 0},${alpha * vacio * 0.8})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(x + 0.5, y + 0.5, lado - 1, lado - 1, radio);
          ctx.stroke();
        }
      }
      frame = requestAnimationFrame(pintar);
    };
    frame = requestAnimationFrame(pintar);
    return () => cancelAnimationFrame(frame);
  }, [datos, disposicion, tamano, visible, t, ultima]);

  /** El cuadro bajo el cursor, en la parada que se ve. */
  const buscar = (x: number, y: number) => {
    if (!disposicion) return -1;
    const arr = disposicion.pos[activa];
    const celda = disposicion.celdas[activa];
    for (let i = 0; i < datos.cuadros.length; i++) {
      const cx = arr[i * 2];
      const cy = arr[i * 2 + 1];
      if (x >= cx && x < cx + celda && y >= cy && y < cy + celda) return i;
    }
    return -1;
  };

  const ir = (parada: number) => {
    setEncima(null);
    if (pinned) {
      const node = hoja.current;
      if (!node) return;
      const destino = node.getBoundingClientRect().top + window.scrollY + parada * TRAMO + 2;
      if (lenis) lenis.scrollTo(destino, { duration: 1.6 });
      else window.scrollTo({ top: destino, behavior: "smooth" });
      return;
    }
    if (reduce) tBotones.set(parada);
    else animate(tBotones, parada, { duration: 1.8, ease: [0.45, 0, 0.2, 1] });
    setActiva(parada);
  };

  const cuadro = encima ? datos.cuadros[encima.index] : null;

  const lienzoUI = (
    <div ref={marco} className="relative h-full w-full" onMouseLeave={() => setEncima(null)}>
      <Guias disposicion={disposicion} activa={activa} />
      <canvas
        ref={lienzo}
        className={`absolute inset-0 h-full w-full ${cuadro?.pago ? "cursor-pointer" : ""}`}
        onMouseMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const x = event.clientX - box.left;
          const y = event.clientY - box.top;
          const index = buscar(x, y);
          setEncima(index >= 0 ? { index, x, y } : null);
        }}
        onClick={() => {
          if (cuadro?.pago) router.push(`/emergencias/${EMERGENCIA}/pagos/${cuadro.pago.entrega.folio}`);
        }}
        role="img"
        aria-label={`La plata del terremoto en cuadros de $${UNIDAD} M: ${PARADAS[activa]?.nombre ?? ""}.`}
      />
      <Rotulos disposicion={disposicion} activa={activa} />
      <AnimatePresence>
        {cuadro && encima ? (
          <Ficha
            key={cuadro.pago?.entrega.id ?? `saldo-${cuadro.actor}`}
            cuadro={cuadro}
            datos={datos}
            x={encima.x}
            y={encima.y}
            ancho={tamano.ancho}
            alto={tamano.alto}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );

  const panel = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={activa}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.4, ease: easeSalida }}
      >
        <Texto datos={datos} parada={activa} conLista={!disposicion?.bandas.length} />
      </motion.div>
    </AnimatePresence>
  );

  const fondo = (
    <div
      className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_72%_42%,rgba(27,111,101,0.42),transparent_70%),radial-gradient(50%_40%_at_10%_100%,rgba(14,74,68,0.5),transparent_70%)]"
      aria-hidden
    />
  );

  if (!pinned) {
    return (
      <motion.section
        ref={hoja}
        id="sigue-la-plata"
        data-fondo="oscuro"
        aria-label="A dónde se fue la plata"
        className="relative z-20 overflow-clip bg-bosque-950 py-20 text-white"
      >
        {fondo}
        <div className={`${container} relative`}>
          <div className="min-h-[18rem]">{panel}</div>
          <div className="mt-8">
            <Clave />
          </div>
          <div className="mt-10 mb-20 h-[58svh] min-h-[22rem]">{lienzoUI}</div>
          <Chips activa={activa} ir={ir} />
        </div>
      </motion.section>
    );
  }

  return (
    <motion.section
      ref={hoja}
      id="sigue-la-plata"
      data-fondo="oscuro"
      aria-label="A dónde se fue la plata"
      className="relative z-20 -mt-11 overflow-clip bg-bosque-950 text-white"
      style={{ height: `calc(100svh + ${ultima * TRAMO + FIN}px)`, borderTopLeftRadius: radio, borderTopRightRadius: radio }}
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        {fondo}
        <div className={`${container} relative grid h-full grid-cols-[24rem_minmax(0,1fr)] gap-16 pt-[108px] pb-10`}>
          <div className="flex min-h-0 flex-col">
            {panel}
            <div className="mt-auto">
              <Clave />
              <Indice activa={activa} ir={ir} progreso={progresoScroll} />
            </div>
          </div>
          <div className="min-h-0 pt-2">{lienzoUI}</div>
        </div>
      </div>
    </motion.section>
  );
}

/* ---------- Lo que se lee en cada parada ---------- */

const PARADAS = [
  { nombre: "Quién la puso" },
  { nombre: "Quién la compra" },
  { nombre: "En qué" },
  { nombre: "Dónde llega" },
  { nombre: "Cómo va" },
];

function Texto({ datos, parada, conLista }: { datos: Datos; parada: number; conLista: boolean }) {
  const { view, actores, sumas, asignado, saldo } = datos;
  const comprometido = view.totales.comprometido;
  const rubros = datos.paradas[2].grupos.filter((grupo) => grupo.key !== SIN_ASIGNAR);
  const lugares = datos.paradas[3].grupos.filter((grupo) => grupo.key !== SIN_ASIGNAR);

  const encabezado = (titulo: ReactNode, lead: ReactNode) => (
    <>
      <p className="flex items-center gap-3 text-[13px] text-white/50">
        <span className="num text-white/80">0{parada + 1}</span>
        <span className="h-px w-8 bg-white/25" aria-hidden />
        Sigue la plata
      </p>
      <h2 className="mt-5 font-display text-[clamp(2.2rem,3.1vw,3rem)] leading-[0.98] font-semibold tracking-[-0.04em]">{titulo}</h2>
      <p className="mt-5 text-[16px] leading-relaxed text-white/68">{lead}</p>
    </>
  );

  if (parada === 0)
    return (
      <>
        {encabezado(
          <>
            {money(comprometido)}
            <br />
            <span className="text-white/45">en la caja</span>
          </>,
          `${number(actores.length)} actores comprometieron la plata del terremoto. Cada uno ejecuta lo suyo, así que el tinte de un cuadro dice quién lo puso y quién lo gasta.`,
        )}
        {conLista ? (
          <ul className="mt-7 space-y-2.5">
            {actores.map((actor, index) => (
              <li key={actor.id} className="flex items-center justify-between gap-4 text-[14.5px]">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="size-3 shrink-0 rounded-[3px]" style={{ backgroundColor: tinte(index) }} aria-hidden />
                  <span className="truncate text-white">{actor.name}</span>
                </span>
                <span className="num shrink-0 text-white/60">{money(actor.manages)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </>
    );

  if (parada === 1)
    return (
      <>
        {encabezado(
          "Quién la compra",
          "Cada actor compra con lo suyo. Los cuadros llenos ya tienen una asignación aprobada; los vacíos son el saldo que todavía puede asignar.",
        )}
        <Cifras
          items={[
            { label: "Asignado", value: asignado, note: `${percent(asignado, comprometido)} % de la caja` },
            { label: "Sin asignar", value: saldo, note: `${percent(saldo, comprometido)} % de la caja` },
          ]}
        />
      </>
    );

  if (parada === 2)
    return (
      <>
        {encabezado("En qué se compra", "La misma plata, ahora por rubro. Cada rubro tiene un tope que sale de su porcentaje de la caja, y ninguna compra lo pasa.")}
        <Cifras items={rubros.slice(0, 2).map((grupo) => ({ label: grupo.label, value: grupo.value, note: `${percent(grupo.value, comprometido)} % de la caja` }))} />
      </>
    );

  if (parada === 3)
    return (
      <>
        {encabezado("Dónde llega", "Por municipio. Cada cuadro sigue atado a su pago: el mismo folio para quien compra, el proveedor, SECOP y cualquier persona.")}
        <Cifras items={lugares.slice(0, 2).map((grupo) => ({ label: grupo.label, value: grupo.value, note: `${percent(grupo.value, comprometido)} % de la caja` }))} />
      </>
    );

  return (
    <>
      {encabezado("Cómo va cada peso", "Un pago sale solo con sus tres llaves giradas: cupo, datos y recibido. Lo rojo lo frenó una regla y espera la decisión de una persona.")}
      <Cifras
        items={(Object.keys(FASES) as Fase[]).map((fase) => ({ label: FASES[fase].label, value: sumas[fase], color: FASES[fase].hex }))}
      />
      <Link
        href={`/emergencias/${EMERGENCIA}/pagos`}
        className="mt-7 inline-flex h-11 items-center gap-1.5 rounded-full bg-white px-5 text-[14.5px] font-semibold text-tinta transition-colors hover:bg-white/85"
      >
        Ver todos los pagos
        <ArrowUpRight className="size-4" aria-hidden />
      </Link>
    </>
  );
}

function Cifras({ items }: { items: { label: string; value: number; note?: string; color?: string }[] }) {
  return (
    <dl className={`mt-8 grid gap-5 border-t border-white/12 pt-6 ${items.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="flex items-center gap-1.5 truncate text-[13px] text-white/55">
            {item.color ? <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} aria-hidden /> : null}
            {item.label}
          </dt>
          <dd className={`num mt-1.5 font-display font-semibold tracking-[-0.03em] text-white ${items.length === 2 ? "text-[30px]" : "text-[23px]"} leading-none`}>
            <CountUp value={item.value} format={money} duration={1} />
          </dd>
          {item.note ? <dd className="mt-1.5 text-[12.5px] text-white/45">{item.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** Cuánto vale un cuadro y qué hacer con él. */
function Clave() {
  return (
    <div className="mb-7 flex max-w-[21rem] items-start gap-3 text-[13.5px] leading-snug text-white/50">
      <span className="mt-[3px] grid shrink-0 grid-cols-2 gap-[2px]" aria-hidden>
        <span className="size-[6px] rounded-[1.5px] bg-white/85" />
        <span className="size-[6px] rounded-[1.5px] bg-white/85" />
        <span className="size-[6px] rounded-[1.5px] bg-white/85" />
        <span className="size-[6px] rounded-[1.5px] ring-1 ring-white/60 ring-inset" />
      </span>
      <p>
        <span className="text-white/85">Cada cuadro, unos ${UNIDAD} M.</span> Pasa sobre uno para ver el rastro de su pago; tócalo para abrirlo.
      </p>
    </div>
  );
}

/** El índice de las paradas, con una línea que se llena con el scroll. */
function Indice({ activa, ir, progreso }: { activa: number; ir: (parada: number) => void; progreso: MotionValue<number> }) {
  return (
    <nav aria-label="Paradas" className="relative">
      <span className="absolute top-[15px] bottom-[15px] left-[5px] w-px bg-white/15" aria-hidden />
      <motion.span className="absolute top-[15px] bottom-[15px] left-[5px] w-px origin-top bg-white" style={{ scaleY: progreso }} aria-hidden />
      <ol>
        {PARADAS.map((parada, index) => {
          const actual = index === activa;
          return (
            <li key={parada.nombre}>
              <button type="button" onClick={() => ir(index)} aria-current={actual ? "step" : undefined} className="group flex w-full items-center gap-4 py-[7px] text-left">
                <span
                  className={`relative size-[11px] shrink-0 rounded-full transition-colors duration-300 ${
                    index <= activa ? "bg-white" : "bg-bosque-950 ring-1 ring-white/30 ring-inset"
                  }`}
                  aria-hidden
                />
                <span className={`num w-5 text-[12px] ${actual ? "text-white" : "text-white/35"}`}>0{index + 1}</span>
                <span className={`text-[15px] transition-colors ${actual ? "font-semibold text-white" : "text-white/50 group-hover:text-white/85"}`}>{parada.nombre}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** En celular, las paradas en píldoras. */
function Chips({ activa, ir }: { activa: number; ir: (parada: number) => void }) {
  const chip = (current: boolean) =>
    `rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-colors ${current ? "bg-white text-tinta" : "bg-white/8 text-white/75 hover:bg-white/15 hover:text-white"}`;
  return (
    <nav aria-label="Paradas" className="flex flex-wrap gap-1.5">
      {PARADAS.map((parada, index) => (
        <button key={parada.nombre} type="button" onClick={() => ir(index)} className={chip(activa === index)} aria-current={activa === index ? "step" : undefined}>
          <span className="num mr-1.5 opacity-50">0{index + 1}</span>
          {parada.nombre}
        </button>
      ))}
    </nav>
  );
}

/* ---------- Lo que acompaña a los cuadros ---------- */

const fundido = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.45, ease: easeSalida } };

/** Las líneas de referencia, detrás de los cuadros. */
function Guias({ disposicion, activa }: { disposicion: Disposicion | null; activa: number }) {
  if (!disposicion) return null;
  return (
    <AnimatePresence initial={false}>
      <motion.div key={activa} {...fundido} className="pointer-events-none absolute inset-0" aria-hidden>
        {disposicion.guias[activa].map((guia) => (
          <div key={guia.label} className="absolute right-0 border-t border-dashed border-white/[0.1]" style={{ top: guia.y, left: Math.max(disposicion.margen - 8, 0) }}>
            {disposicion.margen > 0 ? <span className="num absolute top-0 -left-2 -translate-x-full -translate-y-1/2 text-[11px] whitespace-nowrap text-white/40">{guia.label}</span> : null}
          </div>
        ))}
        {activa > 0 ? <div className="absolute right-0 border-t border-white/25" style={{ top: disposicion.base, left: Math.max(disposicion.margen - 8, 0) }} /> : null}
      </motion.div>
    </AnimatePresence>
  );
}

/** Los nombres y las cifras: al lado de la caja en la primera parada, encima y debajo de cada columna en las demás. */
function Rotulos({ disposicion, activa }: { disposicion: Disposicion | null; activa: number }) {
  if (!disposicion) return null;
  const rotulos = disposicion.rotulos[activa];
  const caja = rotulos.length === 1;
  const compacto = !caja && rotulos.some((rotulo) => rotulo.ancho < 62);
  const total = rotulos.reduce((sum, rotulo) => sum + rotulo.value, 0);

  return (
    <AnimatePresence initial={false}>
      <motion.div key={activa} {...fundido} className="pointer-events-none absolute inset-0">
        {caja ? (
          <Bandas disposicion={disposicion} />
        ) : compacto ? (
          // Grupos angostos (celular): los nombres van en una lista corrida, en el orden de las columnas
          <ul className="absolute inset-x-0 flex flex-wrap gap-x-4 gap-y-1.5" style={{ top: disposicion.base + 12 }}>
            {rotulos.map((rotulo, index) => (
              <li key={rotulo.key} className="text-[12.5px] leading-tight">
                <span className="num text-white/45">{index + 1}.</span>{" "}
                <span className={rotulo.key === SIN_ASIGNAR ? "text-white/55" : "text-white"}>{rotulo.label}</span>{" "}
                <span className="num text-white/55">{money(rotulo.value)}</span>
              </li>
            ))}
          </ul>
        ) : (
          rotulos.map((rotulo, index) => (
            <div key={rotulo.key}>
              <motion.p
                className={`num absolute font-display text-[19px] leading-none font-semibold tracking-[-0.025em] ${rotulo.key === SIN_ASIGNAR ? "text-white/50" : "text-white"}`}
                style={{ left: rotulo.x, top: rotulo.top - 30 }}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 + index * 0.05, ease: easeSalida }}
              >
                <CountUp value={rotulo.value} format={money} duration={0.9} />
              </motion.p>
              <div className="absolute" style={{ left: rotulo.x, top: disposicion.base + 12, width: rotulo.ancho + 22 }}>
                <p className={`text-[13px] leading-tight font-semibold ${rotulo.key === SIN_ASIGNAR ? "text-white/55" : "text-white"}`}>{rotulo.label}</p>
                <p className="num mt-1 text-[12px] text-white/45">{percent(rotulo.value, total)}&nbsp;%</p>
              </div>
            </div>
          ))
        )}
      </motion.div>
    </AnimatePresence>
  );
}

/** Al lado de la caja, cada actor a la altura de su franja, con una línea que lo une. */
function Bandas({ disposicion }: { disposicion: Disposicion }) {
  const { bandas, bordeCaja } = disposicion;
  if (!bandas.length) return null;
  const total = bandas.reduce((sum, banda) => sum + banda.value, 0);
  const x1 = bordeCaja + 10;
  const x2 = bordeCaja + 34;
  const x3 = bordeCaja + 52;
  return (
    <>
      <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        {bandas.map((banda, index) => (
          <motion.path
            key={banda.key}
            d={`M ${x1} ${banda.y} H ${x2} L ${x3} ${banda.yLabel} H ${x3 + 12}`}
            fill="none"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth={1}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.7, delay: 0.2 + index * 0.08, ease: easeSalida }}
          />
        ))}
      </svg>
      {bandas.map((banda, index) => (
        <motion.div
          key={banda.key}
          className="absolute flex -translate-y-1/2 items-start gap-2.5"
          style={{ left: x3 + 20, top: banda.yLabel }}
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.35 + index * 0.08, ease: easeSalida }}
        >
          <span className="mt-[3px] size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: banda.color }} aria-hidden />
          <span>
            <span className="block max-w-[11rem] text-[13px] leading-tight font-semibold text-white">{banda.label}</span>
            <span className="num mt-0.5 block text-[12px] text-white/50">
              {money(banda.value)} · {percent(banda.value, total)} %
            </span>
          </span>
        </motion.div>
      ))}
    </>
  );
}

/* ---------- La ficha de un cuadro ---------- */

type EstadoPaso = "hecho" | "frenado" | "pendiente";

const estadoLlave = (pago: Pago, key: KeyId, fecha?: string): EstadoPaso =>
  pago.keys[key].state === "frenada" ? "frenado" : fecha || pago.keys[key].state === "girada" ? "hecho" : "pendiente";

function pasosDe(pago: Pago): { label: string; estado: EstadoPaso; fecha?: string }[] {
  const { asignacion, entrega } = pago;
  return [
    { label: "Asignado", estado: estadoLlave(pago, "cupo", asignacion.date), fecha: asignacion.date },
    { label: "Facturado", estado: estadoLlave(pago, "datos", entrega.invoice?.date), fecha: entrega.invoice?.date },
    { label: "Recibido", estado: estadoLlave(pago, "recibido", entrega.received?.date), fecha: entrega.received?.date },
    { label: "Girado", estado: entrega.paid ? "hecho" : "pendiente", fecha: entrega.paid },
  ];
}

function Ficha({ cuadro, datos, x, y, ancho, alto }: { cuadro: Cuadro; datos: Datos; x: number; y: number; ancho: number; alto: number }) {
  const W = 300;
  const izquierda = Math.max(x + 18 + W > ancho ? x - 18 - W : x + 18, 0);
  // En la mitad de abajo la ficha crece hacia arriba, para que no se salga de la pantalla
  const estilo = y > alto * 0.45 ? { left: izquierda, bottom: Math.max(alto - y - 40, 0), width: W } : { left: izquierda, top: Math.max(y - 40, 0), width: W };
  const anim = { initial: { opacity: 0, scale: 0.96 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0 }, transition: { duration: 0.18 } };
  const clase = "pointer-events-none absolute z-10 rounded-[22px] bg-papel p-5 text-tinta shadow-[0_30px_60px_-20px_rgba(0,0,0,0.7)]";

  if (!cuadro.pago) {
    const actor = datos.actores[cuadro.actor];
    return (
      <motion.div {...anim} className={clase} style={estilo}>
        <p className="text-[13px] text-niebla">Saldo sin asignar</p>
        <p className="mt-1 text-[16px] font-semibold">{actor?.name}</p>
        <p className="num mt-3 font-display text-[26px] leading-none font-semibold tracking-[-0.03em]">{money(Math.max(cuadro.saldo ?? 0, 0))}</p>
        <p className="mt-2 text-[13.5px] leading-snug text-niebla">
          De {money(actor?.manages ?? 0)} que maneja. Lo puede asignar a una compra mientras el rubro tenga cupo.
        </p>
      </motion.div>
    );
  }

  const { pago } = cuadro;
  const fase = FASES[faseDe(pago)];
  const razon = pago.phase === "frenada" ? reasonOf(pago) : null;
  const pasos = pasosDe(pago);
  return (
    <motion.div {...anim} className={clase} style={estilo}>
      <div className="flex items-center justify-between gap-3">
        <span className="num text-[13px] font-medium text-niebla">{pago.entrega.folio}</span>
        <span className={`text-[13px] font-semibold ${fase.ink}`}>{fase.label}</span>
      </div>
      <p className="mt-1.5 text-[15.5px] leading-snug font-semibold">
        {pago.asignacion.title}, entrega {pago.entrega.n}
      </p>
      <p className="mt-0.5 truncate text-[13px] text-niebla">{(pago.provider?.name ?? pago.asignacion.provider).replace(/\.$/, "")}</p>
      <p className="num mt-3 font-display text-[26px] leading-none font-semibold tracking-[-0.03em]">{money(pago.entrega.amount)}</p>
      <ol className="mt-4 grid grid-cols-4 border-t border-linea pt-3.5">
        {pasos.map((paso, index) => (
          <li key={paso.label} className="min-w-0">
            <span className="flex items-center">
              {paso.estado === "hecho" ? (
                <span className="size-3 shrink-0 rounded-full bg-bosque-700" aria-hidden />
              ) : paso.estado === "frenado" ? (
                <span className="grid size-3 shrink-0 place-items-center rounded-full bg-alerta text-white" aria-hidden>
                  <X className="size-2" strokeWidth={3.4} />
                </span>
              ) : (
                <span className="size-3 shrink-0 rounded-full ring-2 ring-tinta/20 ring-inset" aria-hidden />
              )}
              {index < pasos.length - 1 ? (
                <span className={`mx-1 h-[2px] flex-1 rounded-full ${pasos[index + 1].estado === "hecho" ? "bg-bosque-700" : "bg-tinta/12"}`} aria-hidden />
              ) : null}
            </span>
            <span className={`mt-1.5 block text-[12px] font-medium ${paso.estado === "frenado" ? "text-alerta" : paso.estado === "hecho" ? "text-tinta" : "text-humo"}`}>
              {paso.label}
            </span>
            <span className="num block text-[11.5px] text-niebla">{paso.estado === "frenado" ? "No giró" : paso.fecha ? dateTiny(paso.fecha) : "Falta"}</span>
          </li>
        ))}
      </ol>
      {razon ? <p className="mt-3 border-l-2 border-alerta pl-2.5 text-[12.5px] leading-snug">{razon.text}</p> : null}
    </motion.div>
  );
}
