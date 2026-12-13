"use client";

import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue, type Variants } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { reasonOf } from "@/components/emergencia/pago-frenado";
import { Rise, WordReveal } from "@/components/motion/reveal";
import { StatusDot, statusText } from "@/components/shell/emergencia-band";
import { EMERGENCIAS } from "@/lib/datos";
import { useDemo } from "@/lib/demo";
import { foto } from "@/lib/fotos";
import { money, number, percent, rubroName } from "@/lib/llaves";
import { easeCortina, easeSalida } from "@/lib/motion";
import { button, container } from "@/lib/ui";
import { vistaOf, type Vista } from "@/lib/vista";

/** La foto de cada emergencia en la portada: paisajes anchos que aguantan la pantalla completa. */
const FOTO: Record<string, string> = { "terremoto-2026": "rio-2", "mojana-2026": "rio", "atrato-2025": "lancha" };

/** Segundos que se queda cada emergencia antes de pasar sola a la siguiente. */
const DURACION = 8;

/** Una capa de foto. La última es la que se ve; las de abajo se quitan cuando la de arriba termina de entrar. */
interface Capa {
  key: number;
  slide: number;
  /** 1 si entró desde la derecha (avanzar), −1 si desde la izquierda. */
  dir: 1 | -1;
}

/*
 * La portada: a la izquierda, fija, la frase que dice qué es la plataforma; detrás, una foto por emergencia que entra
 * como cortina; a la derecha, una tarjeta de vidrio con los datos en vivo de esa emergencia, distinta en cada una.
 * `cover` va de 0 a 1 mientras la hoja siguiente sube: la foto se acerca y se oscurece, y el contenido se va.
 */
export function Carrusel({ cover }: { cover: MotionValue<number> }) {
  const demo = useDemo();
  const reduce = useReducedMotion();
  const views = EMERGENCIAS.map((emergencia) => vistaOf(emergencia.id, demo));
  const count = views.length;

  const [capas, setCapas] = useState<Capa[]>([{ key: 0, slide: 0, dir: 1 }]);
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [hold, setHold] = useState(false);
  const [covered, setCovered] = useState(false);
  const top = capas[capas.length - 1];
  const index = top.slide;
  const view = views[index];

  // Con "reducir movimiento" arranca en pausa; la persona decide si lo reproduce
  const paused = userPaused ?? Boolean(reduce);
  const playing = !paused && !hold && !covered;

  useMotionValueEvent(cover, "change", (value) => setCovered(value > 0.5));

  const goTo = (slide: number, dir: 1 | -1) =>
    setCapas((current) => {
      const last = current[current.length - 1];
      if (last.slide === slide) return current;
      return [...current, { key: last.key + 1, slide, dir }];
    });
  const step = (dir: 1 | -1) => goTo((index + dir + count) % count, dir);
  const entered = (key: number) => setCapas((current) => current.slice(Math.max(0, current.findIndex((capa) => capa.key === key))));

  const photoScale = useTransform(cover, [0, 1], [1, 1.12]);
  const darken = useTransform(cover, [0, 1], [0, 0.6]);
  const contentOpacity = useTransform(cover, [0, 0.5], [1, 0]);
  const contentY = useTransform(cover, [0, 1], [0, -70]);
  const cardScale = useTransform(cover, [0, 1], [1, 0.86]);

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Emergencias que se siguen en Tres Llaves"
      className="relative isolate h-full overflow-hidden bg-noche text-white"
      onFocus={() => setHold(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHold(false);
      }}
    >
      {/* Fotos */}
      <motion.div aria-hidden className="absolute inset-0 -z-10" style={reduce ? undefined : { scale: photoScale }}>
        {capas.map((capa, position) => (
          <FotoCapa
            key={capa.key}
            capa={capa}
            first={capa.key === 0}
            coveredBy={position < capas.length - 1 ? capas[capas.length - 1].dir : null}
            reduce={Boolean(reduce)}
            onEntered={entered}
          />
        ))}
        {/* Las tres fotos se bajan desde el principio, para que la cortina nunca descubra un vacío */}
        <div className="invisible absolute size-0 overflow-hidden">
          {views.map((item) => (
            <Image key={item.emergencia.id} src={foto(FOTO[item.emergencia.id]).src} alt="" fill sizes="100vw" loading="eager" />
          ))}
        </div>
      </motion.div>

      {/* Velos para que el texto siempre se lea */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-black/80 via-black/40 to-black/10" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-2/5 bg-gradient-to-t from-black/75 to-transparent" />
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-black/50 to-transparent" />
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-20 bg-black" style={{ opacity: reduce ? 0 : darken }} />

      <motion.div className="flex h-full flex-col" style={reduce ? undefined : { opacity: contentOpacity, y: contentY }}>
        <div className={`${container} grid flex-1 items-center gap-12 pt-28 pb-8 [@media(max-height:700px)]:pt-24 [@media(max-height:700px)]:pb-4 [@media(max-height:520px)]:pt-20 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-16`}>
          {/* Lo que es: no cambia con las fotos */}
          <div>
            <WordReveal
              as="h1"
              when="mount"
              text="Cada pago de la emergencia se revisa antes de salir"
              className="max-w-[13ch] font-display text-[clamp(3rem,5.3vw,5.4rem)] leading-[0.95] max-sm:text-[2.6rem] font-semibold tracking-[-0.045em] [@media(max-height:700px)]:text-[clamp(2.4rem,4.4vw,3.6rem)] [@media(max-height:520px)]:text-[2.1rem]"
            />
            <Rise when="mount" delay={0.4}>
              <p className="mt-7 max-w-[34rem] text-[18.5px] leading-relaxed text-white/85 max-sm:mt-5 max-sm:text-[16px] [@media(max-height:700px)]:mt-4 [@media(max-height:700px)]:text-[16px] [@media(max-height:600px)]:hidden">
                Estado, ONG, cooperación y empresas registran aquí el gasto de la emergencia. Un pago sale de la caja solo con tres llaves:
                cupo en el rubro, factura verificada y el recibido de la comunidad. Cualquiera puede seguirlo.
              </p>
            </Rise>
            <Rise when="mount" delay={0.55}>
              <div className="mt-9 flex flex-wrap gap-3 max-sm:mt-7 [@media(max-height:700px)]:mt-6">
                <Link href="#como-funciona" className={button({ variant: "light", size: "lg" })}>
                  Cómo funciona
                </Link>
                <Link href="/emergencias" className={button({ variant: "outlineLight", size: "lg" })}>
                  Ver las emergencias
                </Link>
              </div>
            </Rise>
          </div>

          {/* La emergencia al frente */}
          {/* En una ventana de escritorio muy baja la tarjeta no cabe al lado: se queda solo el texto. En una laptop
              de 720 a 820 de alto se encoge (zoom, no scale, para que también ocupe menos) y las píldoras siguen a la vista */}
          <motion.div
            className="hidden [@media(max-height:700px)]:[zoom:0.75] [@media(min-height:701px)_and_(max-height:820px)]:[zoom:0.82] [@media(min-width:1024px)_and_(min-height:680px)]:block"
            initial={reduce ? false : { opacity: 0, x: 48 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 1, delay: 0.6, ease: easeSalida }}
            onMouseEnter={() => setHold(true)}
            onMouseLeave={() => setHold(false)}
          >
            <motion.div style={reduce ? undefined : { scale: cardScale }} className="origin-right">
              <Tarjeta view={view} live={paused} />
            </motion.div>
          </motion.div>
        </div>

        {/* Controles */}
        <div className={`${container} flex items-end justify-between gap-3 pb-9 sm:gap-6 [@media(max-height:700px)]:pb-5`}>
          {/* En el celular las píldoras van en una sola fila que se desliza de lado, en vez de apilarse y salirse por abajo */}
          <div
            className="-my-2 flex min-w-0 gap-2.5 overflow-x-auto py-2 [scrollbar-width:none] md:flex-wrap md:overflow-visible [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Elegir emergencia"
          >
            {views.map((item, slide) => (
              <Pildora
                key={item.emergencia.id}
                view={item}
                active={slide === index}
                delay={0.75 + slide * 0.08}
                reduce={Boolean(reduce)}
                onClick={() => goTo(slide, slide > index ? 1 : -1)}
              >
                {slide === index && !paused ? (
                  <span aria-hidden className="absolute inset-x-5 bottom-1.5 h-[2px] overflow-hidden rounded-full bg-tinta/15">
                    <span
                      key={top.key}
                      className="block h-full origin-left rounded-full bg-tinta"
                      style={{ animation: `progreso ${DURACION}s linear forwards`, animationPlayState: playing ? "running" : "paused" }}
                      onAnimationEnd={() => step(1)}
                    />
                  </span>
                ) : null}
              </Pildora>
            ))}
          </div>
          <Rise when="mount" delay={0.95} y={12}>
            <div className="flex gap-2">
              {/* En el celular se cambia tocando las píldoras: las flechas no caben */}
              <span className="hidden gap-2 sm:flex">
                <Control label="Emergencia anterior" onClick={() => step(-1)}>
                  <ChevronLeft className="size-5" aria-hidden />
                </Control>
                <Control label="Emergencia siguiente" onClick={() => step(1)}>
                  <ChevronRight className="size-5" aria-hidden />
                </Control>
              </span>
              <Control label={paused ? "Reproducir" : "Pausar"} onClick={() => setUserPaused(!paused)}>
                {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
              </Control>
            </div>
          </Rise>
        </div>
      </motion.div>

      {/* Crédito de la foto, en vertical sobre el borde derecho */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.a
          key={index}
          href={foto(FOTO[view.emergencia.id]).url}
          target="_blank"
          rel="noreferrer"
          className="absolute top-1/2 right-3 z-30 hidden -translate-y-1/2 rotate-180 text-[11px] text-white/50 transition-colors [writing-mode:vertical-rl] hover:text-white xl:block"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: 0.6 } }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
        >
          Foto: {foto(FOTO[view.emergencia.id]).author}, {foto(FOTO[view.emergencia.id]).license}. {foto(FOTO[view.emergencia.id]).place}
        </motion.a>
      </AnimatePresence>
    </section>
  );
}

/*
 * Una foto que entra como cortina: la capa de afuera corre de un borde al otro y la de adentro corre al revés, así la
 * foto casi no se mueve mientras se descubre. Cuando otra capa entra encima, esta se corre un poco hacia el lado
 * contrario y se oscurece. Al llegar, la foto se asienta despacio (de 1,08 a 1).
 */
function FotoCapa({
  capa,
  first,
  coveredBy,
  reduce,
  onEntered,
}: {
  capa: Capa;
  first: boolean;
  coveredBy: 1 | -1 | null;
  reduce: boolean;
  onEntered: (key: number) => void;
}) {
  const info = foto(FOTO[EMERGENCIAS[capa.slide].id]);
  const still = first || reduce;
  return (
    <motion.div
      className="absolute inset-0"
      animate={{ x: coveredBy && !reduce ? `${-coveredBy * 14}%` : "0%" }}
      transition={{ duration: 1.2, ease: easeCortina }}
    >
      <motion.div
        className="absolute inset-0 overflow-hidden"
        initial={still ? false : { x: `${capa.dir * 100}%` }}
        animate={{ x: "0%" }}
        transition={{ duration: 1.2, ease: easeCortina }}
        onAnimationComplete={() => onEntered(capa.key)}
      >
        <motion.div
          className="absolute inset-0"
          initial={still ? false : { x: `${-capa.dir * 85}%` }}
          animate={{ x: "0%" }}
          transition={{ duration: 1.2, ease: easeCortina }}
        >
          <motion.div
            className="absolute inset-0"
            initial={reduce ? false : { scale: 1.08 }}
            animate={{ scale: 1 }}
            transition={{ duration: first ? 2.4 : 9, ease: easeSalida }}
          >
            <Image src={info.src} alt={info.alt} fill priority={first} sizes="100vw" className="object-cover" style={{ objectPosition: info.focus }} />
          </motion.div>
        </motion.div>
      </motion.div>
      <motion.div
        className="absolute inset-0 bg-black"
        initial={false}
        animate={{ opacity: coveredBy ? 0.55 : 0 }}
        transition={{ duration: 1.2, ease: easeCortina }}
      />
    </motion.div>
  );
}

function Pildora({
  view,
  active,
  delay,
  reduce,
  onClick,
  children,
}: {
  view: Vista;
  active: boolean;
  delay: number;
  reduce: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const { emergencia } = view;
  const info = foto(FOTO[emergencia.id]);
  return (
    <motion.button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay, ease: easeSalida }}
      className={`relative flex shrink-0 items-center gap-3 rounded-full py-1.5 pr-6 pl-1.5 text-left transition-colors duration-300 ${
        active ? "bg-white text-tinta" : "bg-black/30 text-white ring-1 ring-white/20 backdrop-blur-md ring-inset hover:bg-black/45"
      }`}
    >
      <span className="relative size-11 shrink-0 overflow-hidden rounded-full">
        <Image src={info.src} alt="" fill sizes="44px" className="object-cover" style={{ objectPosition: info.focus }} />
      </span>
      <span className="leading-tight">
        <span className="block text-[14.5px] font-semibold whitespace-nowrap">{emergencia.name}</span>
        <span className={`block text-[12.5px] whitespace-nowrap ${active ? "text-niebla" : "text-white/65"}`}>
          {emergencia.status === "activa" ? `Activa, día ${view.day}` : "Cerrada y calificada"}
        </span>
      </span>
      {children}
    </motion.button>
  );
}

function Control({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-12 place-items-center rounded-full bg-black/30 text-white ring-1 ring-white/20 backdrop-blur-md transition-colors ring-inset hover:bg-white hover:text-tinta"
    >
      {children}
    </button>
  );
}

/* ---------- Tarjeta de vidrio: una forma distinta por emergencia ---------- */

const contenido: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: easeSalida, staggerChildren: 0.07, delayChildren: 0.05 } },
  exit: { opacity: 0, y: -14, transition: { duration: 0.22, ease: "easeIn" } },
};
const fila: Variants = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: easeSalida } } };

function Tarjeta({ view, live }: { view: Vista; live: boolean }) {
  const { emergencia } = view;
  return (
    <div
      aria-live={live ? "polite" : "off"}
      className="relative flex h-[35.5rem] flex-col overflow-hidden rounded-[30px] bg-black/35 p-7 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.7)] ring-1 ring-white/15 backdrop-blur-2xl ring-inset"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={emergencia.id} variants={contenido} initial="hidden" animate="show" exit="exit" className="flex flex-1 flex-col">
          <motion.div variants={fila} className="flex items-center gap-3">
            <StatusDot emergencia={emergencia} light />
            <span className="leading-tight">
              <span className="block text-[17px] font-semibold tracking-[-0.01em]">{emergencia.name}</span>
              <span className="block text-[13.5px] text-white/60">
                {statusText(emergencia)}, {emergencia.place}
              </span>
            </span>
          </motion.div>
          {emergencia.status === "cerrada" ? <Cerrada view={view} /> : view.totales.frenado > 0 ? <Frenados view={view} /> : <Falta view={view} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Pie({ href, children }: { href: string; children: ReactNode }) {
  return (
    <motion.div variants={fila} className="mt-auto pt-5">
      <Link href={href} className="group inline-flex items-center gap-2 text-[15px] font-semibold text-white">
        {children}
        <ArrowUpRight className="size-4 text-white/60 transition-[color,transform] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" aria-hidden />
      </Link>
    </motion.div>
  );
}

/** El terremoto: cuánto se giró, cómo va el resto de la plata y los pagos que una regla frenó. */
function Frenados({ view }: { view: Vista }) {
  const { totales } = view;
  const total = Math.max(totales.comprometido, 1);
  const sinAsignar = Math.max(totales.comprometido - totales.girado - totales.espera - totales.frenado, 0);
  const segmentos = [
    { label: "Girado", value: totales.girado, color: "bg-bosque-200" },
    { label: "Espera una llave", value: totales.espera, color: "bg-maiz-400" },
    { label: "Frenado", value: totales.frenado, color: "bg-[#e3705f]" },
    { label: "Sin asignar", value: sinAsignar, color: "bg-white/15" },
  ];
  const frenados = view.pagos.filter((pago) => pago.phase === "frenada" && !pago.rejected).slice(0, 3);
  return (
    <>
      <motion.div variants={fila} className="mt-7">
        <p className="text-[13.5px] text-white/60">Girado con sus tres llaves</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="num font-display text-[44px] leading-none font-semibold tracking-[-0.04em]">{money(totales.girado)}</span>
          <span className="num text-[14px] text-white/60">de {money(totales.comprometido)}</span>
        </p>
      </motion.div>
      <motion.div variants={fila} className="mt-5">
        <div className="flex h-2 gap-[3px] overflow-hidden rounded-full">
          {segmentos.map((segmento, position) => (
            <motion.span
              key={segmento.label}
              className={`h-full rounded-full ${segmento.color}`}
              initial={{ width: 0 }}
              animate={{ width: `${(segmento.value / total) * 100}%` }}
              transition={{ duration: 1, delay: 0.25 + position * 0.08, ease: easeSalida }}
            />
          ))}
        </div>
        <div className="mt-3 flex justify-between gap-3 text-[12.5px] text-white/60">
          {segmentos.slice(1, 3).map((segmento) => (
            <span key={segmento.label} className="flex items-center gap-1.5">
              <span className={`size-2 rounded-full ${segmento.color}`} aria-hidden />
              {segmento.label} <span className="num font-semibold text-white">{money(segmento.value)}</span>
            </span>
          ))}
        </div>
      </motion.div>
      <motion.p variants={fila} className="mt-7 border-t border-white/15 pt-5 text-[13.5px] text-white/60">
        Frenados antes de salir
      </motion.p>
      <ul className="mt-1">
        {frenados.map((pago) => {
          const reason = reasonOf(pago);
          return (
            <motion.li key={pago.entrega.id} variants={fila}>
              <Link
                href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`}
                className="-mx-3 block rounded-2xl px-3 py-2.5 transition-colors hover:bg-white/10"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-[14.5px] font-semibold">
                    {pago.entrega.folio} <span className="font-normal text-white/60">frenó {reason?.key}</span>
                  </span>
                  <span className="num text-[14.5px] font-semibold">{money(pago.entrega.amount)}</span>
                </span>
                <span className="block truncate text-[13px] text-white/60">{reason?.text}</span>
              </Link>
            </motion.li>
          );
        })}
      </ul>
      <Pie href={`/emergencias/${view.emergencia.id}`}>Seguir esta emergencia</Pie>
    </>
  );
}

/** Una emergencia activa sin frenos: lo que las alcaldías pidieron y todavía nadie cubre. */
function Falta({ view }: { view: Vista }) {
  const faltan = [...view.necesidades]
    .filter((necesidad) => necesidad.pending > 0)
    .sort((a, b) => b.pending / b.qty - a.pending / a.qty)
    .slice(0, 3);
  return (
    <>
      <motion.div variants={fila} className="mt-7">
        <p className="text-[13.5px] text-white/60">Girado con sus tres llaves</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="num font-display text-[44px] leading-none font-semibold tracking-[-0.04em]">{money(view.totales.girado)}</span>
          <span className="num text-[14px] text-white/60">de {money(view.totales.comprometido)}</span>
        </p>
      </motion.div>
      <motion.p variants={fila} className="mt-7 border-t border-white/15 pt-5 text-[13.5px] text-white/60">
        Lo que más falta
      </motion.p>
      <ul className="mt-2 space-y-3.5">
        {faltan.map((necesidad) => {
          const covered = Math.min(necesidad.covered, necesidad.qty);
          return (
            <motion.li key={necesidad.id} variants={fila}>
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[14.5px] font-semibold">
                  {rubroName(necesidad.rubro)} <span className="font-normal text-white/60">en {necesidad.municipioName}</span>
                </span>
                <span className="num shrink-0 text-[13px] text-white/60">{percent(covered, necesidad.qty)} % asignado</span>
              </span>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden>
                <motion.span
                  className="block h-full rounded-full bg-white"
                  initial={{ width: 0 }}
                  animate={{ width: `${(covered / necesidad.qty) * 100}%` }}
                  transition={{ duration: 1, delay: 0.3, ease: easeSalida }}
                />
              </span>
              <span className="mt-1.5 block text-[12.5px] text-white/60">
                Faltan {number(necesidad.pending)} {necesidad.unit}
              </span>
            </motion.li>
          );
        })}
      </ul>
      <Pie href={`/emergencias/${view.emergencia.id}/territorio`}>Ver lo que pidió cada municipio</Pie>
    </>
  );
}

/** Una emergencia cerrada: su nota, de qué sale y lo que nunca se pagó. */
function Cerrada({ view }: { view: Vista }) {
  const { calificacion, totales } = view;
  return (
    <>
      <motion.div variants={fila} className="mt-6 flex items-end gap-3">
        <span className="num font-display text-[88px] leading-[0.8] font-semibold tracking-[-0.05em]">
          {calificacion.nota.toLocaleString("es-CO", { minimumFractionDigits: 1 })}
        </span>
        <span className="pb-1 text-[14px] text-white/60">de 5, calculada con sus pagos</span>
      </motion.div>
      <ul className="mt-6 space-y-2.5 border-t border-white/15 pt-5">
        {calificacion.medidas.map((medida) => (
          <motion.li key={medida.id} variants={fila} className="grid grid-cols-[minmax(0,1fr)_5rem_3.5rem] items-center gap-3 text-[13.5px]">
            <span className="truncate text-white/75">{medida.label}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden>
              <motion.span
                className="block h-full rounded-full bg-white"
                initial={{ width: 0 }}
                animate={{ width: `${medida.score * 100}%` }}
                transition={{ duration: 1, delay: 0.3, ease: easeSalida }}
              />
            </span>
            <span className="num text-right font-semibold">{medida.value}</span>
          </motion.li>
        ))}
      </ul>
      {totales.rechazado > 0 ? (
        <motion.p variants={fila} className="mt-5 text-[13.5px] text-white/70">
          <span className="num font-semibold text-white">{money(totales.rechazado)}</span> se rechazaron antes de pagarse y nunca salieron de la caja.
        </motion.p>
      ) : null}
      <Pie href={`/emergencias/${view.emergencia.id}/calificacion`}>Ver cómo se calificó</Pie>
    </>
  );
}
