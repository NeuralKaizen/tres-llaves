"use client";

import Link from "next/link";

import { CountUp, Rise, WordReveal } from "@/components/motion/reveal";
import { button, container } from "@/lib/ui";

const HECHOS = [
  {
    figure: <CountUp value={84} format={(value) => `${Math.round(value)} %`} />,
    fact: "de los contratos del sismo que se lograron identificar fueron directos.",
    answer: "Tres Llaves no frena la compra urgente. Frena el pago que no cuadra.",
  },
  {
    figure: "+$1 billón",
    fact: "en compromisos privados quedaron fuera de los registros del Estado.",
    answer: "Aquí entran todos con la misma regla: Estado, cooperación, fundaciones, empresas y personas.",
  },
  {
    figure: "Sin folio",
    fact: "Los contratos no tienen un identificador común: seguir un peso es trabajo de detective.",
    answer: "Cada entrega lleva un folio, el mismo para todos: TL-TER-0103.",
  },
];

/** El problema, en tres cifras del reto, y lo que Tres Llaves cambia en cada una. */
export function Porque() {
  return (
    <section aria-labelledby="porque-titulo" className="bg-noche text-white">
      <div className={`${container} py-28 lg:py-36`}>
        <WordReveal
          id="porque-titulo"
          text="En una emergencia la plata sale rápido y se pierde de vista"
          className="max-w-[18ch] font-display text-[clamp(2.5rem,4.6vw,4.4rem)] leading-[1] font-semibold tracking-[-0.04em]"
        />
        <Rise delay={0.2}>
          <p className="mt-6 max-w-[36rem] text-[18px] leading-relaxed text-white/65">Así quedó el gasto del terremoto del 10 de agosto, según los datos del reto.</p>
        </Rise>
        <ol className="mt-20 grid border-t border-white/15 lg:grid-cols-3">
          {HECHOS.map((hecho, index) => (
            <li key={hecho.fact} className={`flex flex-col pt-10 pb-4 lg:pr-12 ${index > 0 ? "border-t border-white/15 lg:border-t-0 lg:border-l lg:pl-12" : ""}`}>
              <Rise delay={index * 0.15}>
                <p className="num font-display text-[clamp(3rem,4.4vw,4.4rem)] leading-none font-semibold tracking-[-0.05em] whitespace-nowrap">{hecho.figure}</p>
                <p className="mt-5 text-[18px] leading-relaxed text-white/85">{hecho.fact}</p>
                <p className="mt-8 border-l-2 border-white/40 pl-4 text-[16px] leading-relaxed text-white/60">{hecho.answer}</p>
              </Rise>
            </li>
          ))}
        </ol>
        <Rise delay={0.2}>
          <div className="mt-16 flex flex-wrap items-center justify-between gap-x-10 gap-y-6 border-t border-white/15 pt-10">
            <p className="max-w-[38rem] text-[18px] leading-relaxed text-white/85">
              ¿Y si Tres Llaves hubiera existido el día del terremoto? Pasamos los contratos reales que publica SECOP por las mismas reglas de esta plataforma.
            </p>
            <Link href="/emergencias/terremoto-2026/prueba" className={button({ variant: "light", size: "lg" })}>
              Ver la prueba con los contratos reales
            </Link>
          </div>
        </Rise>
        <p className="mt-14 text-[13.5px] text-white/40">Cifras del reto «Gasto de la emergencia con control previo», GovTech Hackathon 2026.</p>
      </div>
    </section>
  );
}
