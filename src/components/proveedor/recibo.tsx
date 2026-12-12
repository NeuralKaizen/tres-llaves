"use client";

import { ArrowRight, ArrowUpRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { PhaseChip, StateIcon, STATE_WORD } from "@/components/base/llaves";
import { KEYS, money, number } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import type { Estado } from "@/lib/proveedor/panel";
import { button, card } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

/**
 * El recibo de una entrega: cuánto, para quién y sus tres llaves. Cuando cambias de entrega, las llaves vuelven a
 * girar hasta su estado. Abajo, en una frase, cuándo te pagan.
 */
export function ReciboEntrega({ pago, estado }: { pago: Pago; estado: Estado }) {
  const reduce = useReducedMotion();
  const { asignacion, entrega, municipio } = pago;
  return (
    <div className={`${card} recibo-borde p-8 pb-14`}>
      <div className="flex items-center justify-between gap-4">
        <span className="num text-[14px] font-medium text-niebla">{entrega.folio}</span>
        <PhaseChip phase={pago.phase} rejected={pago.rejected} />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={entrega.id}
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: 0.3, ease: easeSalida }}
        >
          <p className="num mt-4 font-display text-[48px] leading-none font-semibold tracking-[-0.045em] text-tinta">{money(entrega.amount)}</p>
          <p className="mt-2 text-[15px] text-niebla">
            {asignacion.title}, entrega {entrega.n}
          </p>
          <dl className="mt-6 space-y-2.5 border-t border-dashed border-linea pt-5 text-[14.5px]">
            {[
              ["Para", `${number(entrega.qty)} ${asignacion.unit} en ${municipio?.name ?? ""}`],
              ["Compra", pago.buyer],
              ["Factura", entrega.invoice ? entrega.invoice.number : "Todavía no la subes"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6">
                <dt className="text-niebla">{label}</dt>
                <dd className={`num text-right ${label === "Factura" && !entrega.invoice ? "font-medium text-maiz-800" : "text-tinta"}`}>{value}</dd>
              </div>
            ))}
          </dl>
        </motion.div>
      </AnimatePresence>

      <ul className="mt-7 grid grid-cols-3 gap-3 border-t border-dashed border-linea pt-6">
        {KEYS.map((key, index) => {
          const state = pago.keys[key.id].state;
          return (
            <li key={key.id} className="flex flex-col items-center gap-2 text-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={`${entrega.id}-${state}`}
                  initial={reduce ? false : { scale: 0.4, opacity: 0, rotate: -60 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  exit={reduce ? undefined : { scale: 0.4, opacity: 0 }}
                  transition={{ duration: 0.45, delay: index * 0.08, ease: easeSalida }}
                  className="grid size-11 place-items-center"
                >
                  <StateIcon state={state} className="size-11" />
                </motion.span>
              </AnimatePresence>
              <span className="text-[14px] font-semibold text-tinta">{key.name}</span>
              <span className={`-mt-1.5 text-[12.5px] ${state === "frenada" ? "text-alerta" : "text-niebla"}`}>{STATE_WORD[state]}</span>
            </li>
          );
        })}
      </ul>

      <div className="mt-7 border-t border-dashed border-linea pt-6">
        <p className={`text-[16.5px] leading-snug font-semibold ${estado.phase === "frenada" ? "text-alerta" : "text-tinta"}`}>{estado.text}</p>
        {estado.next ? <p className="mt-1.5 text-[14.5px] leading-snug text-niebla">{estado.next}</p> : null}
        {estado.tuyo ? (
          <Link href={`/proveedor/entregas?pago=${entrega.folio}`} className={`mt-6 w-full ${button({ variant: "go", size: "lg" })}`}>
            Subir la factura
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        ) : (
          <Link href={`/emergencias/${pago.emergencia}/pagos/${entrega.folio}`} className="mt-5 inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-tinta">
            Ver el viaje completo de este pago
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}
