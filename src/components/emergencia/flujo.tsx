"use client";

import { motion, useReducedMotion } from "motion/react";

import { money, percent } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { dot, type Tone } from "@/lib/ui";
import type { Totales } from "@/lib/vista";

/**
 * De cada peso comprometido, cuánto ya se giró, cuánto espera una llave, cuánto está frenado y cuánto falta por
 * asignar. Una sola barra, de lado a lado: se lee de izquierda a derecha.
 */
export function MoneyFlow({ totales }: { totales: Totales }) {
  const reduce = useReducedMotion();
  const libre = Math.max(totales.comprometido - totales.asignado, 0);
  const parts: { id: string; label: string; value: number; tone: Tone; bar: string }[] = [
    { id: "girado", label: "Girado", value: totales.girado, tone: "ok", bar: "bg-bosque-700" },
    { id: "espera", label: "Espera una llave", value: totales.espera, tone: "espera", bar: "bg-maiz-400" },
    { id: "frenado", label: "Frenado", value: totales.frenado, tone: "alerta", bar: "bg-alerta" },
    { id: "libre", label: "Sin asignar", value: libre, tone: "neutral", bar: "bg-piedra" },
  ];
  const total = Math.max(totales.comprometido, 1);

  return (
    <div>
      <div className="flex h-16 w-full overflow-hidden rounded-[18px] bg-piedra" role="img" aria-label={parts.map((part) => `${part.label}: ${money(part.value)}`).join(", ")}>
        {parts.map((part, index) =>
          part.value > 0 ? (
            <motion.div
              key={part.id}
              className={`h-full ${part.bar} ${index > 0 ? "border-l-2 border-papel" : ""}`}
              initial={reduce ? false : { width: 0 }}
              whileInView={{ width: `${(part.value / total) * 100}%` }}
              viewport={{ once: true, margin: "0px 0px -10% 0px" }}
              transition={{ duration: 1.2, delay: 0.1 + index * 0.12, ease: easeSalida }}
            />
          ) : null,
        )}
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
        {parts.map((part) => (
          <div key={part.id}>
            <dt className="flex items-center gap-2 text-[14px] font-medium text-niebla">
              <span className={`size-2.5 rounded-full ${dot[part.tone]} ${part.id === "libre" ? "ring-1 ring-humo ring-inset" : ""}`} aria-hidden />
              {part.label}
            </dt>
            <dd className="mt-1.5">
              <span className="num font-display text-[28px] font-semibold tracking-[-0.03em] text-tinta">{money(part.value)}</span>
              <span className="ml-2 text-[14px] text-niebla">{percent(part.value, total)}&nbsp;%</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
