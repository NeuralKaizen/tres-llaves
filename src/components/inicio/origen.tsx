"use client";

import { motion, useTransform, type MotionValue } from "motion/react";

import { container } from "@/lib/ui";

const FRASE = "Tres Llaves existe para que cada peso de una emergencia se pueda seguir, desde que se pide hasta que se paga.";

/**
 * Por qué existe Tres Llaves, en una frase sobre negro. Con `reveal` de 0 a 1 las palabras pasan de apagadas a blancas
 * en orden de lectura. Sin animación llega con `reveal` en 1.
 */
export function Origen({ reveal }: { reveal: MotionValue<number> }) {
  const words = FRASE.split(" ");
  return (
    <section aria-label="Por qué existe Tres Llaves" className={`${container} flex h-full items-center pt-[72px] pb-12 text-white`}>
      <p className="max-w-[62rem] font-display text-[clamp(2.2rem,4.4vw,4.2rem)] leading-[1.08] font-semibold tracking-[-0.035em]">
        <span className="sr-only">{FRASE}</span>
        <span aria-hidden>
          {words.map((word, index) => (
            <Palabra key={index} word={word} reveal={reveal} from={(index / words.length) * 0.8} to={(index / words.length) * 0.8 + 0.2} />
          ))}
        </span>
      </p>
    </section>
  );
}

function Palabra({ word, reveal, from, to }: { word: string; reveal: MotionValue<number>; from: number; to: number }) {
  const opacity = useTransform(reveal, [from, to], [0.22, 1]);
  return (
    <>
      <motion.span style={{ opacity }}>{word}</motion.span>{" "}
    </>
  );
}
