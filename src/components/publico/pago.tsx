"use client";

import { Check, Minus, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, type RefObject } from "react";

import { CheckList, PhaseChip, StateIcon, STATE_WORD } from "@/components/base/llaves";
import { Empty, PageIntro } from "@/components/base/seccion";
import { reasonOf } from "@/components/emergencia/pago-frenado";
import { EMERGENCIAS, type EmergenciaId } from "@/lib/datos";
import { useDemo } from "@/lib/demo";
import { useVista } from "@/lib/flujos";
import { dateLong, KEYS, money, number, when, type KeyId } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { button, card, chip, container, lead as leadClass, sectionTitle } from "@/lib/ui";
import { allPagos, type Pago, type Vista } from "@/lib/vista";

import { faltaDe, llavesPendientes, viajeDe, type Paso, type PasoEstado } from "./derivar";
import { GiroPublico } from "./giro";
import { Capitulo, Dato, HASTA_EL_PIE, useHydrated } from "./partes";
import { ReporteAyuda, ReporteEntrega } from "./reporte";

/** En qué va el pago, en una frase. */
function estadoEnUnaFrase(pago: Pago): string {
  const decision = pago.entrega.decision;
  if (pago.rejected && decision) return `${decision.by} lo rechazó el ${dateLong(decision.date)}. No se pagó y la plata nunca salió de la caja.`;
  if (pago.phase === "pagada") return pago.entrega.paid ? `Se giró el ${dateLong(pago.entrega.paid)}, con sus tres llaves.` : "Se giró con sus tres llaves.";
  if (pago.phase === "frenada") {
    const reason = reasonOf(pago);
    return `${reason ? `La llave de ${reason.key} lo frenó` : "Una regla lo frenó"} antes de pagarse. Ahora lo decide una persona y la plata sigue en la caja.`;
  }
  // Las tres giraron y la plata aún no sale: la plataforma está revisando la factura antes de girar.
  if (llavesPendientes(pago).length === 0) return "Giraron las tres llaves: la plataforma revisa la factura en la DIAN antes de girar.";
  return `En espera: falta ${llavesPendientes(pago)
    .map((key) => faltaDe(pago, key.id))
    .join(" y ")}.`;
}

/* ---------- El viaje ---------- */

const NODE: Record<PasoEstado, string> = {
  hecho: "bg-tinta text-white",
  espera: "bg-maiz-100 text-maiz-800 animate-espera",
  frenado: "bg-alerta text-white",
  pendiente: "bg-piedra text-niebla ring-2 ring-humo/70 ring-inset",
  omitido: "bg-white/70 text-humo",
  rechazado: "bg-niebla text-white",
};

const STEP_CHIP: Partial<Record<PasoEstado, { tone: "espera" | "alerta" | "neutral"; text: string }>> = {
  espera: { tone: "espera", text: "Espera" },
  frenado: { tone: "alerta", text: "Frenado" },
  pendiente: { tone: "neutral", text: "Todavía no" },
  rechazado: { tone: "neutral", text: "Rechazado" },
};

const NOTE_BORDER = { alerta: "border-alerta", espera: "border-maiz-400", neutral: "border-linea" };

function Nodo({ step, index }: { step: Paso; index: number }) {
  const finalDone = step.final && step.state === "hecho";
  const Icon = finalDone ? Check : step.state === "rechazado" ? X : step.state === "omitido" ? Minus : null;
  return (
    <span
      className={`relative z-10 grid size-11 place-items-center rounded-full text-[15px] font-semibold num ${finalDone ? "bg-bosque-700 text-white" : NODE[step.state]}`}
      aria-hidden
    >
      {Icon ? <Icon className="size-5" strokeWidth={2.4} /> : index + 1}
    </span>
  );
}

/**
 * Hasta qué paso llegó la lectura: el último cuyo borde de arriba ya pasó por debajo de la mitad de la pantalla.
 * Se mide con el scroll, así que también vale si alguien salta con un enlace.
 */
function useAlcance(count: number) {
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  const reduce = useReducedMotion();
  const [reached, setReached] = useState(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const line = window.innerHeight * 0.6;
      let last = 0;
      refs.current.forEach((node, index) => {
        if (node && node.getBoundingClientRect().top < line) last = index;
      });
      setReached((current) => Math.max(current, last));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [count]);
  // Con "reducir animaciones" se muestra todo, pero solo después de hidratar: el servidor no sabe la preferencia.
  const hydrated = useHydrated();
  return { refs, reached: reduce && hydrated ? count - 1 : reached };
}

/** El viaje de un peso: una línea de tiempo vertical, numerada, de la necesidad al giro. */
function Viaje({ steps, reached, refs }: { steps: Paso[]; reached: number; refs: RefObject<(HTMLLIElement | null)[]> }) {
  return (
    <ol>
      {steps.map((step, index) => {
        const next = steps[index + 1];
        const solid = next && next.state !== "pendiente" && next.state !== "omitido";
        const stepChip = STEP_CHIP[step.state];
        const muted = step.state === "omitido";
        const seen = index <= reached;
        return (
          <li
            key={step.id}
            ref={(node) => {
              refs.current[index] = node;
            }}
            className={`grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-5 transition-opacity duration-700 md:gap-x-7 ${seen ? "opacity-100" : "opacity-35"}`}
          >
            <span className="relative flex justify-center">
              {next ? (
                <span
                  aria-hidden
                  className={`absolute top-11 bottom-0 left-1/2 -translate-x-1/2 ${solid ? "w-0.5 bg-tinta/25" : "w-0 border-l-2 border-dashed border-humo/70"}`}
                />
              ) : null}
              <Nodo step={step} index={index} />
            </span>
            <div className={`min-w-0 ${next ? "pb-12" : "pb-2"}`}>
              {step.date ? <p className="num pt-0.5 text-[13.5px] text-niebla">{dateLong(step.date)}</p> : null}
              <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${step.date ? "pt-0.5" : "pt-2.5"}`}>
                <h3 className={`font-display text-[22px] leading-tight font-semibold tracking-[-0.022em] ${muted ? "text-niebla" : "text-tinta"}`}>
                  {step.title}
                </h3>
                {stepChip ? <span className={chip(stepChip.tone)}>{stepChip.text}</span> : null}
              </div>
              <p className={`mt-2 max-w-[40rem] text-[16.5px] leading-relaxed ${muted ? "text-niebla" : "text-tinta"}`}>{step.text}</p>
              {step.note ? (
                <div className={`mt-4 max-w-[40rem] border-l-2 pl-4 ${NOTE_BORDER[step.note.tone]}`}>
                  <p className={`text-[15.5px] leading-snug ${step.note.tone === "neutral" ? "text-niebla" : "text-tinta"}`}>{step.note.text}</p>
                  {step.note.source ? <p className="mt-1 text-[13px] text-niebla">{step.note.source}</p> : null}
                </div>
              ) : null}
              {step.detail?.length ? (
                <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-4">
                  {step.detail.map((item) => (
                    <Dato key={item.label} label={item.label}>
                      <span className="num">{item.value}</span>
                    </Dato>
                  ))}
                </dl>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- El recibo ---------- */

/** El paso del viaje en que gira cada llave. */
const KEY_STEP: Record<KeyId, string> = { cupo: "asignacion", datos: "factura", recibido: "recibido" };

/** El recibo del pago, fijo al lado del viaje: cada llave gira cuando la lectura llega a su paso. */
function Recibo({ pago, steps, reached }: { pago: Pago; steps: Paso[]; reached: number }) {
  const reduce = useReducedMotion();
  const { asignacion, entrega } = pago;
  return (
    <div className={`${card} recibo-borde p-7 pb-11`}>
      <div className="flex items-center justify-between gap-4">
        <span className="num text-[14px] font-medium text-niebla">{entrega.folio}</span>
        <PhaseChip phase={pago.phase} rejected={pago.rejected} />
      </div>
      <p className="num mt-5 font-display text-[44px] leading-none font-semibold tracking-[-0.045em] text-tinta">{money(entrega.amount)}</p>
      <p className="mt-2 text-[15px] text-niebla">
        {asignacion.title}, entrega {entrega.n}
      </p>
      <dl className="mt-6 space-y-2.5 border-t border-dashed border-linea pt-5 text-[14.5px]">
        {[
          ["Para", `${number(entrega.qty)} ${asignacion.unit} en ${pago.municipio?.name ?? "el municipio"}`],
          ["Compra", pago.buyer],
          ["Vende", pago.provider?.name ?? "Sin proveedor"],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6">
            <dt className="shrink-0 text-niebla">{label}</dt>
            <dd className="text-right text-tinta">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-6 grid grid-cols-3 gap-2 border-t border-dashed border-linea pt-6">
        {KEYS.map((key) => {
          const at = steps.findIndex((step) => step.id === KEY_STEP[key.id]);
          const shown = at < 0 || reached >= at;
          const state = pago.keys[key.id].state;
          return (
            <li key={key.id} className="flex flex-col items-center gap-2 text-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={shown ? state : "nada"}
                  initial={reduce ? false : { scale: 0.4, opacity: 0, rotate: -40 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  exit={reduce ? undefined : { scale: 0.4, opacity: 0 }}
                  transition={{ duration: 0.45, ease: easeSalida }}
                  className="grid size-10 place-items-center"
                >
                  {shown ? <StateIcon state={state} className="size-10" /> : <span className="size-10 rounded-full border-2 border-dashed border-linea" />}
                </motion.span>
              </AnimatePresence>
              <span className="text-[14px] font-semibold text-tinta">{key.name}</span>
              <span className={`-mt-1.5 text-[12.5px] ${shown && state === "frenada" ? "font-medium text-alerta" : "text-niebla"}`}>
                {shown ? STATE_WORD[state] : "Más abajo"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** El capítulo del viaje: el recibo fijo a un lado y los pasos al otro. */
function ViajeConRecibo({ pago, view }: { pago: Pago; view: Vista }) {
  const steps = viajeDe(pago, view);
  const { refs, reached } = useAlcance(steps.length);
  return (
    <section id="viaje" aria-labelledby="viaje-titulo" className="scroll-mt-36 bg-piedra">
      <div className={`${container} grid gap-14 py-20 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:gap-20 lg:py-24`}>
        <div className="lg:sticky lg:top-40 lg:h-fit">
          <Recibo pago={pago} steps={steps} reached={reached} />
        </div>
        <div className="min-w-0">
          <h2 id="viaje-titulo" className={sectionTitle}>
            El viaje de este peso
          </h2>
          <p className={`mt-3 max-w-[40rem] ${leadClass}`}>
            De lo que pidió el territorio hasta el giro. Cada paso con su fecha y su fuente; lo que aún no pasa dice qué falta.
          </p>
          <div className="mt-12">
            <Viaje steps={steps} reached={reached} refs={refs} />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Las tres llaves ---------- */

function Llaves({ pago }: { pago: Pago }) {
  return (
    <div className="grid gap-x-10 gap-y-12 md:grid-cols-3">
      {KEYS.map((key) => {
        const status = pago.keys[key.id];
        return (
          <div key={key.id} className="border-t border-linea pt-7">
            <div className="flex items-center gap-3">
              <StateIcon state={status.state} className="size-9" />
              <div className="leading-tight">
                <p className="font-display text-[22px] font-semibold tracking-[-0.02em] text-tinta">{key.name}</p>
                <p className={`text-[14px] ${status.state === "frenada" ? "font-medium text-alerta" : "text-niebla"}`}>{STATE_WORD[status.state]}</p>
              </div>
            </div>
            <p className="mt-4 text-[15px] leading-snug text-niebla">
              {key.what}. La gira {key.who.charAt(0).toLowerCase()}
              {key.who.slice(1)}.
            </p>
            <div className="mt-6">
              <CheckList checks={status.checks} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- La página ---------- */

function NoEncontrado({ id, folio }: { id: EmergenciaId; folio: string }) {
  const demo = useDemo();
  const other = allPagos(demo).find((pago) => pago.entrega.folio === folio);
  const otherEmergencia = other ? EMERGENCIAS.find((item) => item.id === other.emergencia) : undefined;
  return (
    <div className={`${container} pt-16 pb-24 lg:pt-24`}>
      {other && otherEmergencia ? (
        <Empty
          title={`El pago ${folio} es de otra emergencia`}
          action={
            <Link href={`/emergencias/${other.emergencia}/pagos/${folio}`} className={button({ variant: "primary", size: "md" })}>
              Ver el pago en {otherEmergencia.name}
            </Link>
          }
        >
          Este folio pertenece a {otherEmergencia.name}. Ábrelo allá para ver su viaje completo.
        </Empty>
      ) : (
        <Empty
          title={`No hay un pago con el folio ${folio}`}
          action={
            <Link href={`/emergencias/${id}/pagos?q=${encodeURIComponent(folio)}`} className={button({ variant: "primary", size: "md" })}>
              Buscarlo en los pagos
            </Link>
          }
        >
          Revisa que el folio esté completo, por ejemplo TL-TER-0103. También puedes buscarlo por el proveedor o el municipio en la lista de pagos.
        </Empty>
      )}
    </div>
  );
}

function Bitacora({ view, pago }: { view: Vista; pago: Pago }) {
  // Lo que nombra el folio o la factura de este pago
  const invoice = pago.entrega.invoice?.number;
  const entries = view.log.filter((entry) => entry.what.includes(pago.entrega.folio) || (invoice ? entry.what.includes(invoice) : false));
  return (
    <Capitulo id="bitacora" tone="noche" title="Lo que dice la bitácora" lead="Todo lo que alguien hizo o dijo sobre este pago, con quién y cuándo.">
      {entries.length ? (
        <ul className="divide-y divide-white/12 border-y border-white/12">
          {entries.map((entry, index) => (
            <li key={`${entry.at}-${index}`} className="grid gap-x-8 gap-y-1 py-6 md:grid-cols-[10rem_minmax(0,1fr)]">
              <span className="num text-[14px] text-white/50">{when(entry.at)}</span>
              <span className="min-w-0">
                <span className="block text-[15.5px] font-semibold text-white">{entry.who}</span>
                <span className="mt-0.5 block max-w-[54rem] text-[15.5px] leading-relaxed text-white/80">{entry.what}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[15.5px] text-white/60">Nadie ha escrito sobre este pago todavía. Sus revisiones están arriba, en las tres llaves.</p>
      )}
    </Capitulo>
  );
}

/** El viaje completo de un pago, buscado por su folio. Nunca muestra el código de recibido. */
export function PagoPublico({ id, folio }: { id: EmergenciaId; folio: string }) {
  const view = useVista(id);
  const hydrated = useHydrated();
  const pago = view.pagos.find((item) => item.entrega.folio === folio);

  // Un pago creado en la demo solo existe en este navegador: antes de leerlo no se dice que no existe.
  if (!pago) return hydrated ? <NoEncontrado id={id} folio={folio} /> : <div className="min-h-[70vh]" />;

  const { emergencia } = view;
  const active = emergencia.status === "activa";
  const municipio = pago.municipio?.name ?? "el municipio";

  return (
    <div className={HASTA_EL_PIE}>
      <div className={container}>
        <PageIntro title={`${pago.asignacion.title}, entrega ${pago.entrega.n}`} lead={estadoEnUnaFrase(pago)} />
      </div>

      <ViajeConRecibo pago={pago} view={view} />

      <Capitulo
        id="llaves"
        tone="blanco"
        title="Las tres llaves y lo que revisó cada una"
        lead="Ningún peso se gira sin las tres. Cada revisión dice contra qué fuente se hizo."
      >
        <Llaves pago={pago} />
        <p className="mt-10 text-[13.5px] text-niebla">En los datos de ejemplo, la DIAN y el RUES son simulados. Jev no es un modelo de IA: es una comparación de palabras, también simulada.</p>
      </Capitulo>

      <GiroPublico pago={pago} />

      {/* Solo se reporta en una emergencia activa y sobre una entrega que no se rechazó */}
      {active && !pago.rejected ? (
        <Capitulo id="reportar" title="¿No llegó o llegó incompleto?">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] lg:gap-20">
            <ReporteAyuda municipio={municipio} />
            <ReporteEntrega pago={pago} />
          </div>
        </Capitulo>
      ) : null}

      <Bitacora view={view} pago={pago} />
    </div>
  );
}
