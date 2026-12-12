"use client";

import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { PHASE_WORD, StateIcon } from "@/components/base/llaves";
import { useVista } from "@/lib/flujos";
import { KEYS, dateShort, money, number, pesos, type KeyId, type KeyState } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { card, container, lead, sectionTitle } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

/** El pago real que cuenta el viaje: agua para Tadó, que espera a la junta. */
const FOLIO = "TL-TER-0103";

interface Step {
  title: string;
  who: string;
  text: string;
  meta?: string;
  /** La llave que gira en este paso. */
  key?: KeyId;
}

function stepsOf(pago: Pago): Step[] {
  const { asignacion, entrega, necesidad, municipio, provider } = pago;
  const place = municipio?.name ?? "el municipio";
  return [
    {
      title: "El municipio pide",
      who: `Alcaldía de ${place}`,
      text: necesidad
        ? `Su evaluación de daños dice que ${number(necesidad.families)} familias necesitan ${number(necesidad.qty)} ${necesidad.unit}.`
        : "Registra lo que necesita.",
      meta: necesidad ? `${necesidad.source}, ${dateShort(necesidad.date)}` : undefined,
    },
    {
      title: "Alguien compra",
      who: pago.buyer,
      text: `Le compra a ${provider?.name ?? "un proveedor"} a ${pesos(asignacion.unitPrice)} cada uno. El rubro de agua tiene cupo, y quien compra lo firma.`,
      meta: dateShort(asignacion.date),
      key: "cupo",
    },
    {
      title: "El proveedor factura",
      who: provider?.name ?? "El proveedor",
      text: entrega.invoice
        ? `Sube la factura ${entrega.invoice.number} por ${money(entrega.invoice.total)}. La DIAN la reconoce, no está cobrada en otro pago y el precio cuadra.`
        : "Todavía no sube la factura.",
      meta: entrega.invoice ? dateShort(entrega.invoice.date) : undefined,
      key: "datos",
    },
    {
      title: "La comunidad confirma",
      who: `Junta de acción comunal de ${place}`,
      text: entrega.received
        ? `Confirmó con su código que llegaron ${number(entrega.received.qty)} ${asignacion.unit}.`
        : `Le llegó un SMS con un código. Cuando cuenten los ${number(entrega.qty)} ${asignacion.unit}, lo confirma y gira la última llave.`,
      meta: entrega.received ? dateShort(entrega.received.date) : "Aquí va hoy",
      key: "recibido",
    },
    {
      title: "Se gira",
      who: "La caja de la emergencia",
      text: entrega.paid
        ? `Salen ${money(entrega.amount)} al proveedor, con el mismo folio para todos.`
        : `${money(entrega.amount)} esperan en la caja. Salen el día que gire la tercera llave, ni uno antes.`,
      meta: entrega.paid ? dateShort(entrega.paid) : undefined,
    },
  ];
}

/** Un paso del viaje: avisa cuando cruza el centro de la pantalla. */
function StepBlock({ step, index, active, onEnter }: { step: Step; index: number; active: boolean; onEnter: () => void }) {
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { margin: "-45% 0px -45% 0px" });
  const enter = useRef(onEnter);
  useEffect(() => {
    enter.current = onEnter;
  });
  useEffect(() => {
    if (inView) enter.current();
  }, [inView]);

  return (
    <li ref={ref} className={`flex min-h-[58vh] flex-col justify-center py-10 transition-opacity duration-500 lg:min-h-[64vh] ${active ? "opacity-100" : "opacity-30"}`}>
      <p className="num font-display text-[64px] leading-none font-semibold tracking-[-0.05em] text-humo">{index + 1}</p>
      <h3 className="mt-6 font-display text-[clamp(2rem,3vw,2.8rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-tinta">{step.title}</h3>
      <p className="mt-3 text-[16px] font-medium text-tinta">
        {step.who}
        {step.key ? <span className="font-normal text-niebla">, gira la llave de {KEYS.find((key) => key.id === step.key)?.name}</span> : null}
      </p>
      <p className="mt-5 max-w-[32rem] text-[19px] leading-relaxed text-niebla">{step.text}</p>
      {step.meta ? <p className="num mt-4 text-[14px] text-humo">{step.meta}</p> : null}
    </li>
  );
}

const KEY_STEP: Record<KeyId, number> = { cupo: 1, datos: 2, recibido: 3 };
const SLOT: Record<KeyState, string> = { girada: "Giró", espera: "Espera", frenada: "Frenada" };

/** El recibo del pago: sus llaves giran a medida que el viaje avanza. */
function Ticket({ pago, reached }: { pago: Pago; reached: number }) {
  const reduce = useReducedMotion();
  const { asignacion, entrega, municipio, provider } = pago;
  const end = reached >= 4;
  return (
    <div className={`${card} recibo-borde mt-10 p-8 pb-12`}>
      <div className="flex items-center justify-between gap-4">
        <span className="num text-[14px] font-medium text-niebla">{entrega.folio}</span>
        <span className="text-[13.5px] font-semibold text-niebla">{end ? PHASE_WORD[pago.phase] : "En la caja"}</span>
      </div>
      <p className="num mt-4 font-display text-[48px] leading-none font-semibold tracking-[-0.045em] text-tinta">{money(entrega.amount)}</p>
      <p className="mt-2 text-[15px] text-niebla">
        {asignacion.title}, entrega {entrega.n}
      </p>
      <dl className="mt-6 space-y-2.5 border-t border-dashed border-linea pt-5 text-[14.5px]">
        {[
          ["Para", `${number(entrega.qty)} ${asignacion.unit} en ${municipio?.name ?? ""}`],
          ["Compra", pago.buyer],
          ["Vende", provider?.name ?? ""],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6">
            <dt className="text-niebla">{label}</dt>
            <dd className="text-right text-tinta">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-7 grid grid-cols-3 gap-3 border-t border-dashed border-linea pt-6">
        {KEYS.map((key) => {
          const shown = reached >= KEY_STEP[key.id];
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
                  className="grid size-11 place-items-center"
                >
                  {shown ? <StateIcon state={state} className="size-11" /> : <span className="size-11 rounded-full border-2 border-dashed border-linea" />}
                </motion.span>
              </AnimatePresence>
              <span className="text-[14px] font-semibold text-tinta">{key.name}</span>
              <span className="-mt-1.5 text-[12.5px] text-niebla">{shown ? SLOT[state] : "Sin girar"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** El viaje de un peso, contado con un pago de verdad: el recibo queda fijo y sus llaves giran al bajar. */
export function Viaje() {
  const view = useVista("terremoto-2026");
  const [active, setActive] = useState(0);
  const pago = view.pagos.find((item) => item.entrega.folio === FOLIO);
  if (!pago) return null;
  const steps = stepsOf(pago);

  return (
    <section id="como-funciona" aria-labelledby="viaje-titulo" className="scroll-mt-20">
      <div className={`${container} grid gap-10 py-24 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] lg:gap-28 lg:py-32`}>
        <div className="lg:sticky lg:top-24 lg:h-fit lg:pt-6">
          <h2 id="viaje-titulo" className={sectionTitle}>
            Así viaja un peso
          </h2>
          <p className={`mt-4 ${lead}`}>Un pago de la demo, paso a paso. Cada llave la gira alguien distinto, y cualquiera puede ver en cuál va.</p>
          <Ticket pago={pago} reached={active} />
          <Link href={`/emergencias/${pago.emergencia}/pagos/${FOLIO}`} className="mt-8 inline-flex items-center gap-2 text-[15px] font-semibold text-tinta">
            Ver este pago en la plataforma
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <ol>
          {steps.map((step, index) => (
            <StepBlock key={step.title} step={step} index={index} active={index === active} onEnter={() => setActive(index)} />
          ))}
        </ol>
      </div>
    </section>
  );
}
