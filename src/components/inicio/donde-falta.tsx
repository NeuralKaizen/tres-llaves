"use client";

import { useLenis } from "lenis/react";
import { ArrowUpRight } from "lucide-react";
import { AnimatePresence, animate, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { usePinned } from "@/components/motion/pinned";
import { porMunicipio, type MunicipioVista } from "@/components/publico/derivar";
import { useDemo } from "@/lib/demo";
import { money, number } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { container } from "@/lib/ui";
import { vistaOf, type Vista } from "@/lib/vista";

import type { Camara, EstadoMapa } from "./mapa-terreno";

const MapaTerreno = dynamic(() => import("./mapa-terreno"), { ssr: false });

const EMERGENCIA = "terremoto-2026";
/** El orden del recorrido: del epicentro hacia el norte, luego al occidente y al sur. */
const ORDEN = ["palmar", "tado", "condoto", "novita", "istmina"];
/**
 * Hacia dónde mira la cámara en cada municipio. Siempre más o menos al oriente: así los cinco quedan separados de
 * izquierda a derecha (de norte a sur) y la cordillera Occidental se ve al fondo.
 */
const RUMBO: Record<string, number> = { palmar: 62, tado: 96, condoto: 72, novita: 100, istmina: 84 };
/** Scroll de un municipio al siguiente, y el que queda al final antes de soltar la hoja. */
const TRAMO = 680;
const FIN = 320;

const GENERAL: Camara = { center: [-76.56, 5.0], zoom: 9.15, pitch: 52, bearing: 78 };
const DESDE_ARRIBA: Camara = { center: [-76.62, 5.0], zoom: 8.4, pitch: 14, bearing: 78 };

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
const suave = (value: number) => (value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2);
const mezcla = (from: number, to: number, amount: number) => from + (to - from) * amount;

/** Entre dos encuadres la cámara se levanta un poco a mitad de camino, como un vuelo corto. */
function entre(from: Camara, to: Camara, amount: number, alza: number): Camara {
  return {
    center: [mezcla(from.center[0], to.center[0], amount), mezcla(from.center[1], to.center[1], amount)],
    zoom: mezcla(from.zoom, to.zoom, amount) - alza * Math.sin(Math.PI * amount),
    pitch: mezcla(from.pitch, to.pitch, amount),
    bearing: mezcla(from.bearing, to.bearing, amount),
  };
}

/** Cada tramo empieza quieto en su parada y luego vuela a la siguiente. */
const vuelo = (t: number, tramo: number) => suave(clamp01((t - tramo - 0.2) / 0.8));

/** `paradas[0]` es la vista general; `t` va de 0 (general) a `paradas.length - 1` (el último municipio). */
function camaraEn(paradas: Camara[], llegada: number, t: number): Camara {
  if (t <= 0) return entre(DESDE_ARRIBA, paradas[0], suave(clamp01(llegada)), 0);
  const tramo = Math.min(Math.floor(t), paradas.length - 2);
  return entre(paradas[tramo], paradas[tramo + 1], vuelo(t, tramo), tramo === 0 ? 0.15 : 0.7);
}

/** La parada que se está mostrando: cambia cuando el vuelo va por la mitad. */
function paradaEn(t: number, total: number) {
  if (t <= 0) return 0;
  const tramo = Math.min(Math.floor(t), total - 2);
  return vuelo(t, tramo) > 0.5 ? tramo + 1 : tramo;
}

interface Lugar extends MunicipioVista {
  girado: number;
  frenado: number;
  espera: number;
}

function lugaresDe(view: Vista): Lugar[] {
  const todos = porMunicipio(view);
  return ORDEN.map((id) => todos.find((item) => item.municipio.id === id))
    .filter((item): item is MunicipioVista => Boolean(item?.municipio.coords))
    .map((item) => {
      const pagos = view.pagos.filter((pago) => pago.municipio?.id === item.municipio.id);
      const suma = (phase: string) => pagos.filter((pago) => pago.phase === phase).reduce((total, pago) => total + pago.entrega.amount, 0);
      return { ...item, girado: suma("pagada"), frenado: suma("frenada"), espera: suma("espera") };
    });
}

/*
 * Dónde falta ayuda en el terremoto, sobre el terreno real del Chocó. En escritorio la hoja se queda fija: arranca con
 * los cinco municipios vistos desde arriba y, al bajar, la cámara vuela de uno a otro. Cada municipio lleva una
 * columna: su alto es cuántas familias tiene, lo blanco es lo que ya tiene quién lo compre. El panel de la izquierda
 * dice qué pidió, qué se giró y qué está frenado. Tocar una columna o un nombre lleva a ese municipio.
 */
export function DondeFalta() {
  const demo = useDemo();
  const view = vistaOf(EMERGENCIA, demo);
  const lugares = lugaresDe(view);
  const pinned = usePinned();
  const reduce = useReducedMotion();
  const lenis = useLenis();

  const hoja = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const cerca = useInView(hoja, { margin: "150% 0px 150% 0px", once: true });
  const [estado, setEstado] = useState<EstadoMapa>("cargando");
  const [activo, setActivo] = useState(0);
  const [crecer, setCrecer] = useState(false);
  const [izquierda, setIzquierda] = useState(0);

  const paradas: Camara[] = [
    GENERAL,
    ...lugares.map((item) => ({ center: item.municipio.coords as [number, number], zoom: 11.3, pitch: 62, bearing: RUMBO[item.municipio.id] ?? 0 })),
  ];
  const ultimo = paradas.length - 1;

  const { scrollYProgress: llegadaScroll } = useScroll({ target: hoja, offset: ["start end", "start start"] });
  const { scrollYProgress: avanceScroll } = useScroll({ target: hoja, offset: ["start start", "end end"] });
  const tScroll = useTransform(avanceScroll, (value) => Math.min((value * (ultimo * TRAMO + FIN)) / TRAMO, ultimo));
  // Sin hoja fija (celular o movimiento reducido) la cámara la mueven los botones
  const tBotones = useMotionValue(0);
  const llegadaFija = useMotionValue(1);
  const t = pinned ? tScroll : tBotones;
  const llegada = pinned ? llegadaScroll : llegadaFija;
  const camara = useTransform([llegada, t] as MotionValue<number>[], ([a, b]: number[]) => camaraEn(paradas, a, b));
  // La hoja sube con el borde redondeado y lo pierde al llegar arriba, para que el mapa quede de borde a borde
  const radio = useTransform(llegadaScroll, [0.85, 1], [44, 0]);

  useMotionValueEvent(t, "change", (value) => setActivo(paradaEn(value, paradas.length)));
  // Las columnas crecen cuando el mapa ya cargó y la hoja casi llegó
  useMotionValueEvent(llegada, "change", (value) => value > 0.7 && setCrecer(true));
  const listo = estado === "listo";

  // El mapa encuadra en lo que el panel deja ver
  useEffect(() => {
    const node = panel.current;
    if (!node || !pinned) return;
    const measure = () => setIzquierda(node.getBoundingClientRect().right);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [pinned]);

  const ir = (parada: number) => {
    if (pinned) {
      const node = hoja.current;
      if (!node) return;
      const top = node.getBoundingClientRect().top + window.scrollY;
      const destino = top + parada * TRAMO + 2;
      if (lenis) lenis.scrollTo(destino, { duration: 1.6 });
      else window.scrollTo({ top: destino, behavior: "smooth" });
      return;
    }
    if (reduce) tBotones.set(parada);
    else animate(tBotones, parada, { duration: 1.6, ease: [0.45, 0, 0.2, 1] });
    setActivo(parada);
  };

  const maxFamilias = Math.max(...lugares.map((item) => item.municipio.families));
  const mapa =
    cerca ? (
      <MapaTerreno
        camara={camara}
        puntos={lugares.map((item) => ({ id: item.municipio.id, coords: item.municipio.coords as [number, number] }))}
        izquierda={pinned ? izquierda : 0}
        onEstado={setEstado}
        marca={(id) => {
          const index = lugares.findIndex((item) => item.municipio.id === id);
          const lugar = lugares[index];
          if (!lugar) return null;
          return (
            <Columna
              lugar={lugar}
              alto={64 + (lugar.municipio.families / maxFamilias) * 120}
              activo={activo === index + 1}
              apagado={activo > 0 && activo !== index + 1}
              crecer={(crecer || !pinned) && listo}
              orden={index}
              onClick={() => ir(index + 1)}
            />
          );
        }}
      />
    ) : null;

  const contenido = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={activo}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.4, ease: easeSalida }}
        className="flex min-h-0 flex-1 flex-col"
      >
        {activo === 0 ? <General view={view} lugares={lugares} ir={ir} /> : <Resumen lugar={lugares[activo - 1]} numero={activo} total={lugares.length} />}
      </motion.div>
    </AnimatePresence>
  );

  if (!pinned) {
    return (
      // El mismo elemento que la versión fija: si cambiara, React montaría otro y el scroll mediría el viejo
      <motion.section ref={hoja} aria-label="Dónde falta ayuda en el terremoto" data-fondo="oscuro" className="relative z-10 bg-noche py-20 text-white">
        <div className={container}>
          <div className="relative h-[62svh] overflow-hidden rounded-[28px] bg-black/30">
            {mapa}
            <Estado estado={estado} />
          </div>
          <div className="mt-8 flex flex-col">{contenido}</div>
          <Ruta lugares={lugares} activo={activo} ir={ir} />
          <Creditos className="mt-8" />
        </div>
      </motion.section>
    );
  }

  return (
    <motion.section
      ref={hoja}
      data-fondo="oscuro"
      aria-label="Dónde falta ayuda en el terremoto"
      className="relative z-10 overflow-clip bg-noche text-white"
      style={{ height: `calc(100svh + ${ultimo * TRAMO + FIN}px)`, borderTopLeftRadius: radio, borderTopRightRadius: radio }}
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        {mapa}
        <Estado estado={estado} />
        <div className={`${container} pointer-events-none absolute inset-x-0 top-[96px] bottom-8`}>
          <div
            ref={panel}
            className="pointer-events-auto flex h-full w-[27rem] flex-col rounded-[28px] bg-noche/80 p-8 ring-1 ring-white/10 backdrop-blur-xl"
          >
            {contenido}
            {activo > 0 ? <Ruta lugares={lugares} activo={activo} ir={ir} /> : null}
          </div>
        </div>
        <Creditos className="absolute right-6 bottom-4 z-10 max-w-[30rem] text-right lg:right-10" />
      </div>
    </motion.section>
  );
}

/** La vista general: qué es este mapa y los cinco municipios para elegir. */
function General({ view, lugares, ir }: { view: Vista; lugares: Lugar[]; ir: (parada: number) => void }) {
  return (
    <>
      <p className="text-[14px] text-white/55">
        {view.emergencia.name}, día {view.day}
      </p>
      <h2 className="mt-2 font-display text-[clamp(2rem,2.8vw,2.6rem)] leading-[1.02] font-semibold tracking-[-0.035em]">Dónde falta ayuda hoy</h2>
      <p className="mt-4 text-[15.5px] leading-relaxed text-white/70">
        Cinco municipios del Chocó. Cada columna es lo que pidió la alcaldía: lo blanco ya tiene quién lo compre y lo vacío todavía no.
      </p>
      <ul className="mt-7 divide-y divide-white/10 border-y border-white/10">
        {lugares.map((lugar, index) => {
          const pct = Math.round(lugar.coverage * 100);
          return (
            <li key={lugar.municipio.id}>
              <button type="button" onClick={() => ir(index + 1)} className="group grid w-full grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-4 py-3.5 text-left">
                <span className="min-w-0">
                  <span className="block truncate text-[15.5px] font-semibold text-white group-hover:underline group-hover:underline-offset-4">{lugar.municipio.name}</span>
                  <span className="block text-[13px] text-white/50">{number(lugar.municipio.families)} familias</span>
                </span>
                <span>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-white/12" aria-hidden>
                    <span className="block h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="mt-1.5 block text-right text-[12.5px] text-white/60">Falta el {100 - pct} %</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-auto pt-6 text-[14px] text-white/50">Baja para recorrerlos o toca uno.</p>
    </>
  );
}

/** Un municipio: qué pidió, cuánto de eso falta y cómo van sus pagos. */
function Resumen({ lugar, numero, total }: { lugar: Lugar; numero: number; total: number }) {
  const { municipio } = lugar;
  return (
    <>
      <p className="flex items-center gap-2.5 text-[14px] text-white/55">
        <span>
          Municipio {numero} de {total}
        </span>
        {municipio.id === "palmar" ? <span className="rounded-full bg-maiz-400 px-2.5 py-0.5 text-[12.5px] font-semibold text-tinta">Epicentro</span> : null}
      </p>
      <h3 className="mt-2 font-display text-[clamp(2rem,2.8vw,2.6rem)] leading-[1.02] font-semibold tracking-[-0.035em]">{municipio.name}</h3>
      <p className="mt-2 text-[15px] text-white/65">{number(municipio.families)} familias en el registro de damnificados</p>

      <p className="mt-7 text-[13.5px] font-medium text-white/55">Lo que pidió la alcaldía</p>
      <ul className="mt-3 space-y-3.5">
        {lugar.necesidades.map((necesidad) => {
          const cubierto = Math.min(necesidad.covered / necesidad.qty, 1);
          const enConvocatoria = Math.min(necesidad.open / necesidad.qty, 1 - cubierto);
          return (
            <li key={necesidad.id}>
              <div className="flex items-baseline justify-between gap-4 text-[14.5px]">
                <span className="truncate text-white">
                  {necesidad.unit.charAt(0).toUpperCase() + necesidad.unit.slice(1)} <span className="num text-white/50">{number(necesidad.qty)}</span>
                </span>
                <span className="shrink-0 text-[13px] text-white/60">
                  {necesidad.pending > 0 ? `Faltan ${number(necesidad.pending)}` : necesidad.open > 0 ? `${number(necesidad.open)} en convocatoria` : "Cubierto"}
                </span>
              </div>
              <span className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-white/12" aria-hidden>
                <span className="h-full bg-white" style={{ width: `${cubierto * 100}%` }} />
                <span className="h-full bg-white/40" style={{ width: `${enConvocatoria * 100}%` }} />
              </span>
            </li>
          );
        })}
      </ul>

      <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
        <Cifra label="Girado" value={money(lugar.girado)} />
        <Cifra label="Frenado" value={money(lugar.frenado)} alerta={lugar.frenado > 0} />
        <Cifra label="Por girar" value={money(lugar.espera)} />
      </dl>

      <Link
        href={`/emergencias/${EMERGENCIA}/territorio#m-${municipio.id}`}
        className="mt-6 inline-flex items-center gap-1.5 self-start text-[15px] font-semibold text-white underline-offset-4 hover:underline"
      >
        Ver {municipio.name} en el territorio
        <ArrowUpRight className="size-4" aria-hidden />
      </Link>
    </>
  );
}

function Cifra({ label, value, alerta = false }: { label: string; value: string; alerta?: boolean }) {
  return (
    <div>
      <dt className="text-[12.5px] text-white/50">{label}</dt>
      <dd className={`num mt-1 font-display text-[19px] font-semibold tracking-[-0.02em] ${alerta ? "text-[#f08a7e]" : "text-white"}`}>{value}</dd>
    </div>
  );
}

/** Los cinco municipios abajo del panel, para saltar entre ellos o volver a la vista general. */
function Ruta({ lugares, activo, ir }: { lugares: Lugar[]; activo: number; ir: (parada: number) => void }) {
  const chip = (current: boolean) =>
    `rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${current ? "bg-white text-tinta" : "bg-white/8 text-white/75 hover:bg-white/15 hover:text-white"}`;
  return (
    <nav aria-label="Municipios" className="mt-auto flex flex-wrap gap-1.5 pt-6">
      <button type="button" onClick={() => ir(0)} className={chip(activo === 0)} aria-current={activo === 0 ? "true" : undefined}>
        Los cinco
      </button>
      {lugares.map((lugar, index) => (
        <button
          key={lugar.municipio.id}
          type="button"
          onClick={() => ir(index + 1)}
          className={chip(activo === index + 1)}
          aria-current={activo === index + 1 ? "true" : undefined}
        >
          {lugar.municipio.name}
        </button>
      ))}
    </nav>
  );
}

/**
 * La columna de un municipio sobre el mapa. Su alto es cuántas familias tiene; lo blanco, cuánto de lo que pidió ya
 * tiene quién lo compre. Crece desde el piso cuando la hoja llega.
 */
function Columna({
  lugar,
  alto,
  activo,
  apagado,
  crecer,
  orden,
  onClick,
}: {
  lugar: Lugar;
  alto: number;
  activo: boolean;
  apagado: boolean;
  crecer: boolean;
  orden: number;
  onClick: () => void;
}) {
  const pct = Math.round(lugar.coverage * 100);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${lugar.municipio.name}: falta el ${100 - pct} % de lo que pidió`}
      className={`group flex cursor-pointer flex-col items-center transition-opacity duration-500 ${apagado ? "opacity-60 hover:opacity-100" : ""}`}
    >
      <span
        className={`mb-2.5 rounded-2xl px-3.5 py-2 text-left whitespace-nowrap shadow-[0_14px_30px_-12px_rgba(0,0,0,0.8)] transition-colors duration-500 ${
          activo ? "bg-papel text-tinta" : "bg-noche/75 text-white backdrop-blur-md group-hover:bg-noche/90"
        }`}
      >
        <span className="block font-display text-[15px] leading-tight font-semibold tracking-[-0.02em]">{lugar.municipio.name}</span>
        <span className={`block text-[12.5px] ${activo ? "text-niebla" : "text-white/65"}`}>Falta el {100 - pct} %</span>
      </span>
      <span className="relative w-3.5 overflow-hidden rounded-full bg-white/15 ring-1 ring-white/45 backdrop-blur-sm" style={{ height: alto }}>
        <motion.span
          className="absolute inset-x-0 bottom-0 rounded-full bg-white"
          initial={{ height: "0%" }}
          animate={{ height: crecer ? `${pct}%` : "0%" }}
          transition={{ duration: 1.2, ease: easeSalida, delay: crecer ? 0.15 + orden * 0.12 : 0 }}
        />
      </span>
      <span className="-mt-1 size-3 rounded-full bg-white ring-4 ring-white/25" />
    </button>
  );
}

function Estado({ estado }: { estado: EstadoMapa }) {
  if (estado === "listo") return null;
  return (
    <p className="pointer-events-none absolute inset-0 grid place-items-center text-[14px] text-white/45">
      {estado === "error" ? "El mapa no cargó. El resumen de cada municipio sigue disponible." : "Cargando el mapa del Chocó"}
    </p>
  );
}

function Creditos({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[11.5px] leading-snug text-white/50 ${className}`}>
      Imagen: Sentinel-2 cloudless 2020 de EOX (s2maps.eu), con datos Copernicus modificados. Relieve: Terrain Tiles de AWS.
    </p>
  );
}
