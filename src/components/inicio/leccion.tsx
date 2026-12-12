"use client";

import { ArrowRight } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRef } from "react";

import { Foto } from "@/components/base/foto";
import { WordReveal } from "@/components/motion/reveal";
import { EMERGENCIAS } from "@/lib/datos";
import { useDemo } from "@/lib/demo";
import { RUBRO_IDS, dateLong, rubroName, type RubroId } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { button, container } from "@/lib/ui";
import { pctsOf, vistaOf } from "@/lib/vista";

/** Tonos de un mismo gris para los rubros: el rubro no es un estado, así que no lleva color. */
const SHADE: Record<RubroId, string> = {
  alimentacion: "bg-tinta text-white",
  agua: "bg-[#3b4744] text-white",
  albergue: "bg-[#66716e] text-white",
  salud: "bg-[#a3aba8] text-tinta",
  aseo: "bg-[#cfd4d1] text-tinta",
};
const ORDER: RubroId[] = ["alimentacion", "agua", "albergue", "salud", "aseo"];

/** "Inundaciones del Atrato" se lee "el Atrato"; "Inundaciones en La Mojana", "La Mojana". */
const shortName = (name: string) => name.replace(/^Inundaciones del /, "el ").replace(/^Inundaciones en /, "");

/** Una barra de reparto. Si `from` viene, la barra arranca ahí y se mueve a su valor cuando entra en pantalla. */
function RepartoBar({ label, values, from }: { label: string; values: Record<RubroId, number>; from?: Record<RubroId, number> }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -20% 0px" });
  const reduce = useReducedMotion();
  return (
    <div ref={ref}>
      <p className="text-[14.5px] font-medium text-tinta">{label}</p>
      <div className="mt-3 flex h-14 overflow-hidden rounded-[16px]">
        {ORDER.map((rubro) => {
          const target = values[rubro];
          const start = from?.[rubro] ?? target;
          return (
            <motion.div
              key={rubro}
              className={`flex min-w-0 items-center overflow-hidden border-r-2 border-piedra px-3 last:border-r-0 ${SHADE[rubro]}`}
              initial={reduce ? false : { width: `${start}%` }}
              animate={{ width: `${seen || reduce ? target : start}%` }}
              transition={{ duration: 1.3, delay: 0.5, ease: easeSalida }}
              title={`${rubroName(rubro)}: ${target} %`}
            >
              <span className="truncate text-[13px] font-semibold whitespace-nowrap">
                {target >= 12 ? <span className="hidden sm:inline">{rubroName(rubro)} </span> : null}
                {target} %
              </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/** Lo que deja una emergencia cerrada: su calificación y el reparto con el que arranca la siguiente. */
export function Leccion() {
  const demo = useDemo();
  const closed = EMERGENCIAS.find((emergencia) => emergencia.status === "cerrada");
  const heir = EMERGENCIAS.find((emergencia) => emergencia.suggestedFrom === closed?.id);
  if (!closed) return null;
  const { calificacion } = vistaOf(closed.id, demo);
  const current = heir ? pctsOf(heir, demo) : undefined;
  const changes = current ? RUBRO_IDS.filter((rubro) => current[rubro] !== calificacion.reparto[rubro]) : [];

  return (
    <section aria-labelledby="leccion-titulo" className="bg-piedra">
      <div className={`${container} py-28 lg:py-36`}>
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-20">
          <div className="relative isolate flex min-h-[34rem] flex-col justify-end overflow-hidden rounded-[32px] bg-noche p-9 text-white">
            <Foto id="lancha" sizes="(min-width: 1024px) 45vw, 100vw" className="-z-10" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/40 to-black/10" />
            <p className="text-[15px] text-white/75">{closed.name}</p>
            <p className="num mt-2 font-display text-[clamp(7rem,12vw,11rem)] leading-[0.82] font-semibold tracking-[-0.06em]">
              {calificacion.nota.toLocaleString("es-CO", { minimumFractionDigits: 1 })}
            </p>
            <p className="mt-4 text-[17px] text-white/80">de 5, del {dateLong(closed.start)} al {closed.end ? dateLong(closed.end) : "cierre"}</p>
          </div>

          <div className="flex flex-col justify-center">
            <WordReveal
              id="leccion-titulo"
              text="Cada emergencia deja una lección"
              className="font-display text-[clamp(2.4rem,4vw,3.6rem)] leading-[1.02] font-semibold tracking-[-0.04em] text-tinta"
            />
            <p className="mt-5 text-[18px] leading-relaxed text-niebla">
              Cuando se cierra, se califica con lo que pasó con su plata: cuánto se giró con sus tres llaves, qué tan rápido, cuántos pagos se frenaron y
              cuánto confirmó la comunidad.
            </p>
            <ul className="mt-8 divide-y divide-linea/80 border-y border-linea/80">
              {calificacion.medidas.map((medida) => (
                <li key={medida.id} className="grid grid-cols-[minmax(0,1fr)_7rem_4.5rem] items-center gap-4 py-3.5">
                  <span className="text-[15px] text-tinta">{medida.label}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-white" aria-hidden>
                    <span className="block h-full rounded-full bg-tinta" style={{ width: `${medida.score * 100}%` }} />
                  </span>
                  <span className="num text-right font-display text-[18px] font-semibold tracking-[-0.02em] text-tinta">{medida.value}</span>
                </li>
              ))}
            </ul>
            <Link href={`/emergencias/${closed.id}/calificacion`} className={`${button({ variant: "secondary" })} mt-8 self-start`}>
              Ver la calificación completa
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>

        {heir && current ? (
          <div className="mt-20 border-t border-linea pt-12">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-16">
              <div>
                <h3 className="font-display text-[28px] leading-[1.1] font-semibold tracking-[-0.03em] text-tinta">La siguiente no arranca de cero</h3>
                <p className="mt-4 text-[16px] leading-relaxed text-niebla">
                  {heir.name} empezó con el reparto que dejó el Atrato entre los cinco rubros
                  {changes.length > 0 ? ", y coordinación lo ajustó a su territorio. Cada cambio queda en la bitácora con su motivo." : "."}
                </p>
                <Link href={`/emergencias/${heir.id}/calificacion`} className="mt-4 inline-block text-[15px] font-medium text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta">
                  Ver cómo va {shortName(heir.name)}
                </Link>
              </div>
              <div className="space-y-7">
                <RepartoBar label={`Lo que dejó ${shortName(closed.name)}`} values={calificacion.reparto} />
                <RepartoBar label={`Con lo que va ${shortName(heir.name)}`} values={current} from={calificacion.reparto} />
                <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[13.5px] text-niebla">
                  {ORDER.map((rubro) => (
                    <li key={rubro} className="flex items-center gap-2">
                      <span className={`size-3 rounded-[4px] ${SHADE[rubro].split(" ")[0]}`} aria-hidden />
                      {rubroName(rubro)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
