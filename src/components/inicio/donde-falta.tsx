"use client";

import { ArrowUpRight } from "lucide-react";
import { useLenis } from "lenis/react";
import { motion, useInView, useMotionValue, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { usePinned } from "@/components/motion/pinned";
import { porMunicipio, type MunicipioVista } from "@/components/publico/derivar";
import { EMERGENCIAS } from "@/lib/datos";
import { COORDENADAS } from "@/lib/datos/coordenadas";
import { useDemo } from "@/lib/demo";
import { number } from "@/lib/llaves";
import { container } from "@/lib/ui";
import { vistaOf, type Vista } from "@/lib/vista";

import { INICIO_RECORRIDO, MESA, botones, indice, largo, momento, paradaEn, relleno } from "./guion";
import type { Alfiler, Calor, EstadoMaqueta } from "./maqueta";

const Maqueta = dynamic(() => import("./maqueta"), { ssr: false });

/** Hacia dónde sale la etiqueta de un alfiler cuando su vecino queda cerca. */
const LADO: Record<string, Lado> = {
  "terremoto-2026": "derecha",
  istmina: "izquierda",
  condoto: "derecha",
  guaranda: "derecha",
  quibdo: "derecha",
  "medio-atrato": "izquierda",
};
type Lado = "arriba" | "derecha" | "izquierda";

interface Lugar extends MunicipioVista {
  lon: number;
  lat: number;
}

interface Crisis {
  view: Vista;
  lugares: Lugar[];
  /** De 0 a 1: en promedio, cuánto de lo pedido todavía no tiene quién lo compre. */
  falta: number;
  familias: number;
  activa: boolean;
  lon: number;
  lat: number;
}

function crisisDe(view: Vista): Crisis {
  const lugares = porMunicipio(view).flatMap((item): Lugar[] => {
    const donde = COORDENADAS[item.municipio.id];
    return donde ? [{ ...item, lon: donde.lng, lat: donde.lat }] : [];
  });
  const { necesidades } = view;
  const cubierto = necesidades.length ? necesidades.reduce((total, item) => total + Math.min(item.covered / item.qty, 1), 0) / necesidades.length : 1;
  const promedio = (valor: (lugar: Lugar) => number) => lugares.reduce((total, lugar) => total + valor(lugar), 0) / Math.max(lugares.length, 1);
  return {
    view,
    lugares,
    falta: 1 - cubierto,
    familias: lugares.reduce((total, lugar) => total + lugar.municipio.families, 0),
    activa: view.emergencia.status === "activa",
    lon: promedio((lugar) => lugar.lon),
    lat: promedio((lugar) => lugar.lat),
  };
}

const pct = (valor: number) => Math.round(valor * 100);

/** Cuánto le falta a un municipio. En una emergencia cerrada ya no falta: quedó sin comprar. */
const faltaDe = (cubierto: number, activa: boolean) =>
  cubierto >= 0.995 ? "Cubierto" : activa ? `Falta el ${100 - pct(cubierto)} %` : `${100 - pct(cubierto)} % sin comprar`;

/*
 * Dónde falta ayuda, en una maqueta de papel de Colombia sobre la mesa. La hoja sube sobre el recorrido y se queda
 * fija; con el scroll las hojas de papel suben una por una, caen los alfileres de las emergencias y la cámara recorre
 * cada una: la pieza de esa zona se levanta de la maqueta y a su lado se abre su ficha, con cuánto le falta a cada
 * municipio. Al final queda el país con sus alfileres. El guion de todo eso está en guion.ts.
 */
export function DondeFalta() {
  const demo = useDemo();
  const pinned = usePinned();
  const lenis = useLenis();
  const crisis = EMERGENCIAS.map((emergencia) => crisisDe(vistaOf(emergencia.id, demo)));
  const orden = crisis.map((item) => item.view.emergencia.id as string);
  const total = largo(orden.length);

  const seccion = useRef<HTMLElement>(null);
  const cerca = useInView(seccion, { margin: "150% 0px 150% 0px", once: true });
  const [estado, setEstado] = useState<EstadoMaqueta>("cargando");
  const [encima, setEncima] = useState<string | null>(null);
  const [parada, setParada] = useState(-1);

  const { scrollYProgress: llegada } = useScroll({ target: seccion, offset: ["start end", "start start"] });
  const { scrollYProgress } = useScroll({ target: seccion, offset: ["start start", "end end"] });
  // La hoja sube con el borde redondeado y lo pierde al llegar arriba
  const radio = useTransform(llegada, [0.8, 1], [44, 0]);

  // Lo que lee la maqueta: los píxeles del guion y cuánto ha subido la hoja. Sin hoja fija (celular o movimiento
  // reducido) la maqueta queda armada, con los alfileres puestos
  const avance = useMotionValue(0);
  const subida = useMotionValue(0);
  useMotionValueEvent(scrollYProgress, "change", (valor) => {
    if (pinned) avance.set(valor * total);
  });
  useMotionValueEvent(llegada, "change", (valor) => {
    if (pinned) subida.set(valor);
  });
  useEffect(() => {
    avance.set(pinned ? scrollYProgress.get() * total : INICIO_RECORRIDO);
    subida.set(pinned ? llegada.get() : 1);
  }, [pinned, total, avance, subida, scrollYProgress, llegada]);

  const titulo = useTransform(avance, (valor) => momento(valor, orden.length).pais);
  const tituloY = useTransform(titulo, [0, 1], [-18, 0]);
  // La fila de botones solo se ve en las paradas: en el país, el índice bajo el título hace de menú. Escondida, tampoco
  // recibe el foco
  const enParada = useTransform(avance, (valor) => botones(momento(valor, orden.length)));
  const paradaTocable = useTransform(enParada, (valor) => (valor > 0.5 ? "auto" : "none"));
  const paradaVisible = useTransform(enParada, (valor) => (valor > 0.02 ? "visible" : "hidden"));
  useMotionValueEvent(avance, "change", (valor) => setParada(momento(valor, orden.length).parada));

  /** Lleva el scroll a la parada de una emergencia (o al país, con -1). */
  const ir = (i: number) => {
    const nodo = seccion.current;
    if (!nodo) return;
    const destino = nodo.getBoundingClientRect().top + window.scrollY + (i < 0 ? INICIO_RECORRIDO : paradaEn(i));
    if (lenis) lenis.scrollTo(destino, { duration: 1.8 });
    else window.scrollTo({ top: destino, behavior: "smooth" });
  };

  const calores: Record<string, Calor> = Object.fromEntries(
    crisis.map((item) => [
      item.view.emergencia.id,
      { lon: item.lon, lat: item.lat, radio: 70 + Math.sqrt(item.familias) * 0.35, fuerza: item.activa ? 0.35 + item.falta * 1.3 : 0 },
    ]),
  );
  const caloresZona: Record<string, Calor[]> = Object.fromEntries(
    crisis.map((item) => [
      item.view.emergencia.id,
      item.lugares.map((sitio) => ({ lon: sitio.lon, lat: sitio.lat, radio: 9 + Math.sqrt(sitio.municipio.families) * 0.08, fuerza: item.activa ? 1 - sitio.coverage : 0 })),
    ]),
  );
  const alfileres: Alfiler[] = [
    ...crisis.map((item) => ({ id: item.view.emergencia.id as string, lon: item.lon, lat: item.lat, zona: null, falta: item.activa && item.falta > 0.005 })),
    ...crisis.flatMap((item) =>
      item.lugares.map((sitio) => ({
        id: sitio.municipio.id,
        lon: sitio.lon,
        lat: sitio.lat,
        zona: item.view.emergencia.id as string,
        falta: item.activa && sitio.coverage < 0.995,
      })),
    ),
  ];

  const etiqueta = (alfiler: Alfiler) => {
    if (alfiler.zona === null) {
      const i = orden.indexOf(alfiler.id);
      const item = crisis[i];
      if (!item) return null;
      const { emergencia } = item.view;
      return (
        <Etiqueta
          lado={LADO[alfiler.id] ?? "arriba"}
          titulo={emergencia.name}
          detalle={item.activa ? `${emergencia.place}, falta el ${pct(item.falta)} %` : `${emergencia.place}, cerrada`}
          alerta={alfiler.falta}
          activa={encima === alfiler.id}
          onClick={() => (pinned ? ir(i) : undefined)}
          href={pinned ? undefined : `/emergencias/${emergencia.id}/mapa`}
          onEncima={(dentro) => setEncima(dentro ? alfiler.id : null)}
        />
      );
    }
    const item = crisis.find((c) => c.view.emergencia.id === alfiler.zona);
    const sitio = item?.lugares.find((lugar) => lugar.municipio.id === alfiler.id);
    if (!item || !sitio) return null;
    return (
      <Etiqueta
        lado={LADO[alfiler.id] ?? "arriba"}
        compacta
        titulo={sitio.municipio.name}
        detalle={faltaDe(sitio.coverage, item.activa)}
        alerta={alfiler.falta}
        activa={encima === alfiler.id}
        href={`/emergencias/${item.view.emergencia.id}/territorio#m-${sitio.municipio.id}`}
        onEncima={(dentro) => setEncima(dentro ? alfiler.id : null)}
      />
    );
  };

  const ficha = (id: string) => {
    const item = crisis.find((c) => c.view.emergencia.id === id);
    return item ? <Ficha crisis={item} encima={encima} onEncima={setEncima} /> : null;
  };

  return (
    <section
      ref={seccion}
      aria-label="Dónde falta ayuda"
      data-fondo="claro"
      className="relative z-10"
      // En escritorio la hoja sube sobre el recorrido, que la espera fijo, y luego se queda fija mientras dura el guion
      style={pinned ? { height: `calc(100svh + ${total}px)`, marginTop: "-100svh" } : undefined}
    >
      <motion.div
        className={`overflow-hidden shadow-[0_-40px_90px_-40px_rgba(23,33,31,0.5)] ${pinned ? "sticky top-0 h-svh min-h-[680px]" : "relative flex flex-col"}`}
        style={{ backgroundColor: MESA, borderTopLeftRadius: radio, borderTopRightRadius: radio }}
      >
        <div className={pinned ? "absolute inset-0" : "relative h-[72svh] min-h-[480px]"}>
          {cerca ? (
            <Maqueta
              emergencias={orden}
              alfileres={alfileres}
              calores={calores}
              caloresZona={caloresZona}
              etiqueta={etiqueta}
              ficha={ficha}
              resaltado={encima}
              avance={avance}
              llegada={subida}
              onEstado={setEstado}
            />
          ) : null}
          {estado !== "listo" ? (
            <p className="pointer-events-none absolute inset-0 grid place-items-center text-[14px] text-niebla">
              {estado === "error" ? "La maqueta no cargó. Cada emergencia tiene su propio mapa en su página." : "Cargando la maqueta de Colombia"}
            </p>
          ) : null}
        </div>

        <motion.div
          className={`${container} pointer-events-none ${pinned ? "absolute inset-x-0 top-0 pt-[124px]" : "relative order-first pt-16"}`}
          style={pinned ? { opacity: titulo, y: tituloY } : undefined}
        >
          <div className="max-w-[26rem]">
            {/* El título puede salirse del ancho del texto: en pantalla grande cabe en un renglón, como «Así viaja un peso» */}
            <h2 className="font-display text-[clamp(2.4rem,4vw,3.6rem)] leading-[1] font-semibold tracking-[-0.04em] text-tinta sm:w-max">Dónde falta ayuda</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-niebla">
              Colombia en papel: cada hoja es una franja de altura. Cada alfiler es una emergencia que gira su plata con Tres Llaves; rojo si todavía le falta.
            </p>
            {pinned ? (
              <ol aria-label="Emergencias" className="mt-9 divide-y divide-black/8">
                {crisis.map((item, i) => (
                  <Fila key={item.view.emergencia.id} crisis={item} i={i} n={orden.length} avance={avance} encima={encima} onEncima={setEncima} ir={ir} />
                ))}
              </ol>
            ) : null}
          </div>
        </motion.div>

        {pinned ? (
          <motion.nav
            aria-label="Emergencias en la maqueta"
            className="absolute inset-x-0 bottom-14 flex justify-center"
            style={{ opacity: enParada, pointerEvents: paradaTocable, visibility: paradaVisible }}
          >
            <ol className="flex items-center gap-1 rounded-full bg-white/80 p-1 shadow-[0_14px_40px_-20px_rgba(23,33,31,0.45)] ring-1 ring-black/5 backdrop-blur-md">
              <li>
                <Paso activo={parada < 0} onClick={() => ir(-1)}>
                  Colombia
                </Paso>
              </li>
              {crisis.map((item, i) => (
                <li key={item.view.emergencia.id}>
                  <Paso activo={parada === i} alerta={item.activa && item.falta > 0.005} onClick={() => ir(i)}>
                    {item.view.emergencia.name}
                  </Paso>
                </li>
              ))}
            </ol>
          </motion.nav>
        ) : (
          <ul className={`${container} grid gap-3 pb-16 sm:grid-cols-3`}>
            {crisis.map((item) => (
              <li key={item.view.emergencia.id}>
                <Ficha crisis={item} encima={encima} onEncima={setEncima} />
              </li>
            ))}
          </ul>
        )}

        <p
          className={`pointer-events-none text-[11.5px] leading-snug text-niebla/80 ${pinned ? "absolute bottom-5 left-6 max-w-[40rem] lg:left-10" : `${container} pb-8`}`}
        >
          Relieve: Terrain Tiles de Mapzen en AWS (SRTM, GMTED y ETOPO1). Límites: geoBoundaries y departamentos del IGAC (CC BY 4.0). Ríos: Natural Earth.
        </p>
      </motion.div>
    </section>
  );
}

/** Una fila del índice bajo el título. Llega con la hoja; su punto y su barra se llenan al caer su alfiler. Lleva a su parada. */
function Fila({
  crisis,
  i,
  n,
  avance,
  encima,
  onEncima,
  ir,
}: {
  crisis: Crisis;
  i: number;
  n: number;
  avance: MotionValue<number>;
  encima: string | null;
  onEncima: (id: string | null) => void;
  ir: (i: number) => void;
}) {
  const { emergencia } = crisis.view;
  const id = emergencia.id as string;
  // Cada fila decide si se ve, si se toca y si recibe el foco: escondida en una parada, no le quita los clics a las
  // etiquetas de los municipios que quedan debajo
  const visible = useTransform(avance, (valor) => indice(momento(valor, n)));
  const tocable = useTransform(visible, (valor) => (valor > 0.5 ? "auto" : "none"));
  const presente = useTransform(visible, (valor) => (valor > 0.02 ? "visible" : "hidden"));
  const lleno = useTransform(avance, (valor) => relleno(momento(valor, n), i));
  const ancho = useTransform(lleno, (valor) => `${pct(1 - crisis.falta) * valor}%`);
  const falta = crisis.activa && crisis.falta > 0.005;
  return (
    <motion.li style={{ pointerEvents: tocable, visibility: presente }}>
      <button
        type="button"
        onClick={() => ir(i)}
        onMouseEnter={() => onEncima(id)}
        onMouseLeave={() => onEncima(null)}
        onFocus={() => onEncima(id)}
        onBlur={() => onEncima(null)}
        className={`-mx-3 grid w-[calc(100%+1.5rem)] grid-cols-[auto_minmax(0,1fr)_7.5rem] items-center gap-x-3.5 rounded-2xl px-3 py-3.5 text-left transition-colors ${
          encima === id ? "bg-white/60" : ""
        }`}
      >
        <span className={`relative size-2.5 rounded-full ring-1 ${falta ? "ring-alerta/60" : "ring-black/20"}`} aria-hidden>
          <motion.span className={`absolute inset-0 rounded-full ${falta ? "bg-alerta" : "bg-white"}`} style={{ scale: lleno, opacity: lleno }} />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-display text-[17px] leading-tight font-semibold tracking-[-0.02em] text-tinta">{emergencia.name}</span>
          <span className="mt-0.5 block text-[13.5px] text-niebla">
            {emergencia.place}, {crisis.lugares.length} municipios
          </span>
        </span>
        {crisis.activa ? (
          <span>
            <span className={`block text-right text-[13px] ${falta ? "text-alerta" : "text-niebla"}`}>{falta ? `Falta el ${pct(crisis.falta)} %` : "Cubierto"}</span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-black/8" aria-hidden>
              <motion.span className="block h-full rounded-full bg-bosque-700" style={{ width: ancho }} />
            </span>
          </span>
        ) : (
          <span className="text-right text-[13px] text-niebla">Cerrada</span>
        )}
      </button>
    </motion.li>
  );
}

/** La ficha de una emergencia: cuánto le falta y cuánto a cada municipio. */
function Ficha({ crisis, encima, onEncima }: { crisis: Crisis; encima: string | null; onEncima: (id: string | null) => void }) {
  const { emergencia } = crisis.view;
  return (
    <article className="w-full rounded-[28px] bg-white p-7 text-tinta shadow-[0_30px_70px_-34px_rgba(23,33,31,0.55)] ring-1 ring-black/5 lg:w-[23rem]">
      <p className="text-[13.5px] text-niebla">
        {emergencia.place}, {crisis.activa ? `día ${crisis.view.day}` : "emergencia cerrada"}, {number(crisis.familias)} familias
      </p>
      <h3 className="mt-1 font-display text-[1.7rem] leading-[1.05] font-semibold tracking-[-0.03em]">{emergencia.name}</h3>
      <p className="mt-4 text-[15px] leading-relaxed">
        {crisis.falta > 0.005
          ? crisis.activa
            ? `Falta el ${pct(crisis.falta)} % de lo que pidieron sus ${crisis.lugares.length} municipios.`
            : `Cerró con el ${pct(crisis.falta)} % de lo que pidieron sus ${crisis.lugares.length} municipios sin quién lo comprara.`
          : `Todo lo que pidieron sus ${crisis.lugares.length} municipios ya tiene quién lo compre.`}
      </p>
      <ul className="mt-5 space-y-1">
        {crisis.lugares.map((sitio) => {
          const falta = sitio.coverage < 0.995;
          return (
            <li key={sitio.municipio.id}>
              <Link
                href={`/emergencias/${emergencia.id}/territorio#m-${sitio.municipio.id}`}
                onMouseEnter={() => onEncima(sitio.municipio.id)}
                onMouseLeave={() => onEncima(null)}
                onFocus={() => onEncima(sitio.municipio.id)}
                onBlur={() => onEncima(null)}
                className={`-mx-3 block rounded-2xl px-3 py-2 transition-colors ${encima === sitio.municipio.id ? "bg-papel" : ""}`}
              >
                <span className="flex items-baseline justify-between gap-4 text-[14.5px]">
                  <span className="truncate font-semibold">{sitio.municipio.name}</span>
                  <span className={`shrink-0 text-[13px] ${falta && crisis.activa ? "text-alerta" : "text-niebla"}`}>
                    {faltaDe(sitio.coverage, crisis.activa)}
                  </span>
                </span>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-piedra" aria-hidden>
                  <span className="block h-full rounded-full bg-bosque-700" style={{ width: `${pct(sitio.coverage)}%` }} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href={`/emergencias/${emergencia.id}/mapa`}
        className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-tinta py-2.5 pr-4 pl-5 text-[14px] font-semibold text-white transition-colors hover:bg-bosque-900"
      >
        Ver el mapa de la emergencia
        <ArrowUpRight className="size-4" aria-hidden />
      </Link>
    </article>
  );
}

function Paso({ activo, alerta = false, onClick, children }: { activo: boolean; alerta?: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={activo ? "step" : undefined}
      className={`flex items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-medium whitespace-nowrap transition-colors ${
        activo ? "bg-tinta text-white" : "text-tinta hover:bg-black/5"
      }`}
    >
      {alerta ? <span className="size-2 rounded-full bg-alerta" aria-hidden /> : null}
      {children}
    </button>
  );
}

/** La etiqueta de un alfiler: una pastilla blanca sobre la cabeza, con el nombre y cuánto falta. */
function Etiqueta({
  lado,
  titulo,
  detalle,
  alerta,
  activa = false,
  compacta = false,
  href,
  onClick,
  onEncima,
}: {
  lado: Lado;
  titulo: string;
  detalle: string;
  alerta: boolean;
  activa?: boolean;
  compacta?: boolean;
  href?: string;
  onClick?: () => void;
  onEncima: (dentro: boolean) => void;
}) {
  const posicion = {
    arriba: "bottom-3 left-0 -translate-x-1/2",
    derecha: "left-4 top-0 -translate-y-1/2",
    izquierda: "right-4 top-0 -translate-y-1/2",
  }[lado];
  const clase = `absolute block text-left whitespace-nowrap ${posicion} ${compacta ? "rounded-xl px-3 py-1.5" : "rounded-2xl px-3.5 py-2"} shadow-[0_12px_28px_-14px_rgba(23,33,31,0.6)] ring-1 transition-colors ${
    activa ? "bg-tinta text-white ring-tinta" : "bg-white text-tinta ring-black/5 hover:bg-papel"
  }`;
  const contenido = (
    <>
      <span className={`block font-display leading-tight font-semibold tracking-[-0.02em] ${compacta ? "text-[14px]" : "text-[15px]"}`}>{titulo}</span>
      <span className={`block ${compacta ? "text-[12px]" : "text-[12.5px]"} ${activa ? "text-white/70" : alerta ? "text-alerta" : "text-niebla"}`}>{detalle}</span>
    </>
  );
  const eventos = {
    onMouseEnter: () => onEncima(true),
    onMouseLeave: () => onEncima(false),
    onFocus: () => onEncima(true),
    onBlur: () => onEncima(false),
  };
  return href ? (
    <Link href={href} className={clase} {...eventos}>
      {contenido}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={clase} {...eventos}>
      {contenido}
    </button>
  );
}
