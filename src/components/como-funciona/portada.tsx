"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";

import { StateIcon } from "@/components/base/llaves";
import { Rise, WordReveal } from "@/components/motion/reveal";
import { useDemo } from "@/lib/demo";
import { KEYS, money, number } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { button, container } from "@/lib/ui";
import { allPagos } from "@/lib/vista";

/** El pago de la demo que tiene Cupo y Datos giradas y espera a la junta: el mismo de la llave de Recibido. */
const FOLIO = "TL-TER-0103";

function Texto() {
  return (
    <div>
      <WordReveal
        as="h1"
        when="mount"
        text="Ningún peso sale sin sus tres llaves"
        className="max-w-[12ch] font-display text-[clamp(3.2rem,6vw,5.6rem)] leading-[0.92] font-semibold tracking-[-0.05em] text-tinta"
      />
      <Rise when="mount" delay={0.35}>
        <p className="mt-7 max-w-[34rem] text-[clamp(1.05rem,1.3vw,1.2rem)] leading-relaxed text-niebla">
          Cada pago de la emergencia necesita tres llaves para salir: que haya cupo en su rubro, que la factura sea legítima y que la comunidad confirme lo
          que llegó. Aquí puedes girarlas tú, con las reglas y los datos de la demo.
        </p>
      </Rise>
    </div>
  );
}

/**
 * La portada de Cómo funciona: un pago real de la demo con sus tres llaves. Cupo y Datos ya giraron y Recibido espera a
 * la junta; el botón baja a la llave de Recibido, que usa el mismo pago.
 */
export function PortadaPago() {
  const demo = useDemo();
  const reduce = useReducedMotion();
  const pago = useMemo(() => allPagos(demo).find((item) => item.entrega.folio === FOLIO), [demo]);
  return (
    <section className={`${container} pt-12 lg:pt-16`}>
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,33rem)] lg:gap-20">
        <Texto />
        {pago ? (
          <Rise when="mount" delay={0.2}>
            <article className="rounded-[28px] bg-white p-7 shadow-[0_40px_80px_-50px_rgba(23,33,31,0.45)] ring-1 ring-linea md:p-8">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <p className="text-[14px] text-niebla">
                    Pago {pago.entrega.folio}, {pago.municipio?.name}
                  </p>
                  <p className="mt-1.5 font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] text-tinta">
                    {number(pago.entrega.qty)} {pago.asignacion.unit}
                  </p>
                  <p className="mt-0.5 text-[14.5px] text-niebla">{pago.provider?.name}</p>
                </div>
                <p className="num font-display text-[32px] leading-none font-semibold tracking-[-0.04em] text-tinta">
                  {money((pago.entrega.qty * pago.asignacion.unitPrice) / 1e6)}
                </p>
              </div>
              <ol className="mt-7 divide-y divide-linea border-y border-linea">
                {KEYS.map((key, index) => {
                  const status = pago.keys[key.id];
                  const check = status.checks.find((item) => /factura|cupo|código/i.test(item.text)) ?? status.checks[0];
                  return (
                    <motion.li
                      key={key.id}
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: 0.7 + index * 0.35, ease: easeSalida }}
                      className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-3.5 py-4"
                    >
                      <StateIcon state={status.state} className="size-8" />
                      <div>
                        <p className="text-[16px] font-semibold text-tinta">
                          {key.name} <span className="font-normal text-niebla">{status.state === "girada" ? "girada" : "espera"}</span>
                        </p>
                        <p className="mt-0.5 text-[14.5px] leading-snug text-niebla">{check?.text}</p>
                      </div>
                    </motion.li>
                  );
                })}
              </ol>
              <div className="mt-6 flex items-center justify-between gap-5">
                <p className="text-[15px] leading-snug text-tinta">La plata no sale hasta que la junta de {pago.municipio?.name} confirme lo que llegó.</p>
                <a href="#llave-recibido" className={`${button({ size: "sm" })} shrink-0`}>
                  Girar Recibido
                </a>
              </div>
            </article>
          </Rise>
        ) : null}
      </div>
    </section>
  );
}
