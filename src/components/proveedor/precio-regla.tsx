"use client";

import { motion, useReducedMotion } from "motion/react";

import { pesos } from "@/lib/llaves";
import { PRICE_TOLERANCE } from "@/lib/revisiones";

export interface MarcaPrecio {
  label: string;
  price: number;
  /** "tu" se dibuja oscuro (o en alerta si pasa el margen); "otro" en gris. */
  kind: "tu" | "otro";
}

/**
 * Una regla de precios: la referencia, el margen de 15 % y, a partir de ahí, la zona donde la plataforma alerta. Las
 * marcas se deslizan cuando cambia el precio (al escribir el tuyo, por ejemplo).
 */
export function PrecioRegla({ refPrice, marcas, unidad, tolerance = PRICE_TOLERANCE }: { refPrice: number; marcas: MarcaPrecio[]; unidad: string; tolerance?: number }) {
  const reduce = useReducedMotion();
  const prices = marcas.map((marca) => marca.price).filter((price) => price > 0);
  const lo = Math.min(refPrice * 0.6, ...prices.map((price) => price * 0.95));
  const hi = Math.max(refPrice * 1.5, ...prices.map((price) => price * 1.05));
  const pos = (price: number) => `${Math.min(Math.max((price - lo) / (hi - lo), 0), 1) * 100}%`;
  const limite = refPrice * (1 + tolerance);

  return (
    <div className="pt-14 pb-16" role="img" aria-label={`Referencia ${pesos(refPrice)} por ${unidad}. ${marcas.map((marca) => `${marca.label}: ${pesos(marca.price)}`).join(". ")}`}>
      <div className="relative h-3">
        <div className="absolute inset-0 rounded-full bg-piedra" />
        <div className="absolute inset-y-0 right-0 rounded-r-full bg-alerta-100" style={{ left: pos(limite) }} />
        <span className="absolute top-6 right-0 text-right text-[12.5px] font-medium text-alerta">Alerta: más de {Math.round(tolerance * 100)}&nbsp;% sobre la referencia</span>

        <span className="absolute top-1/2 h-7 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-tinta/55" style={{ left: pos(refPrice) }} aria-hidden />
        <span className="absolute top-6 -translate-x-1/2 text-center text-[12.5px] whitespace-nowrap text-niebla" style={{ left: pos(refPrice) }}>
          Referencia
          <span className="num block font-semibold text-tinta">{pesos(refPrice)}</span>
        </span>

        {marcas.map((marca) =>
          marca.price > 0 ? (
            <motion.span
              key={marca.label}
              className="absolute top-1/2 z-10 -ml-[9px] -mt-[9px] grid size-[18px] place-items-center"
              initial={false}
              animate={{ left: pos(marca.price) }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 28 }}
            >
              <span
                className={`size-[18px] rounded-full ring-4 ring-white ${
                  marca.kind === "otro" ? "bg-humo" : marca.price > limite ? "bg-alerta" : "bg-tinta"
                }`}
              />
              <span
                className={`num absolute bottom-[26px] rounded-full px-2.5 py-1 text-[12.5px] font-semibold whitespace-nowrap ${
                  marca.kind === "otro" ? "bg-piedra text-niebla" : marca.price > limite ? "bg-alerta text-white" : "bg-tinta text-white"
                }`}
              >
                {marca.label} {pesos(marca.price)}
              </span>
            </motion.span>
          ) : null,
        )}
      </div>
    </div>
  );
}
