"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import type { KeyState } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { container, lead as leadClass, sectionTitle } from "@/lib/ui";

const TONOS = {
  papel: "bg-papel shadow-[0_0_0_100vmax_var(--color-papel)]",
  blanco: "bg-white shadow-[0_0_0_100vmax_var(--color-white)]",
  piedra: "bg-piedra shadow-[0_0_0_100vmax_var(--color-piedra)]",
  noche: "bg-noche text-white shadow-[0_0_0_100vmax_var(--color-noche)]",
} as const;

export type Tono = keyof typeof TONOS;

/**
 * Un capítulo de la página: una franja de lado a lado con su propio fondo, como la portada. Rompe el ancho del
 * panel con márgenes negativos (sin transform, para que lo fijo siga fijo).
 */
export function Franja({
  tono = "papel",
  id,
  ultima = false,
  children,
  className = "",
}: {
  tono?: Tono;
  id?: string;
  /** La última de la página: se come el margen de abajo del panel para llegar al borde. */
  ultima?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-titulo` : undefined}
      className={`-mx-4 [clip-path:inset(0_-100vmax)] sm:-mx-6 lg:-mx-10 scroll-mt-32 ${ultima ? "-mb-24" : ""} ${TONOS[tono]} ${className}`}
    >
      <div className={`${container} py-16 lg:py-24`}>{children}</div>
    </section>
  );
}

/** El título de un capítulo, con su frase y, a la derecha, una acción. Funciona en claro y en oscuro. */
export function Encabezado({ id, title, lead, action, dark = false }: { id?: string; title: string; lead?: ReactNode; action?: ReactNode; dark?: boolean }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
      <div className="max-w-[42rem]">
        <h2 id={id ? `${id}-titulo` : undefined} className={dark ? sectionTitle.replace("text-tinta", "text-white") : sectionTitle}>
          {title}
        </h2>
        {lead ? <p className={`mt-3 ${dark ? leadClass.replace("text-niebla", "text-white/65") : leadClass}`}>{lead}</p> : null}
      </div>
      {action}
    </div>
  );
}

const SELLO: Record<KeyState, string> = {
  girada: "text-bosque-700 border-bosque-700/80",
  espera: "text-maiz-800 border-maiz-800/70",
  frenada: "text-alerta border-alerta/80",
};

/**
 * Un sello de tinta: lo pone la plataforma cuando termina una revisión. Cae con un golpe corto (después de
 * `delay` segundos) cuando responde a una acción; quieto si `still`.
 */
export function Sello({
  state,
  children,
  delay = 0,
  still = false,
  size = "md",
  rotate = -6,
  className = "",
}: {
  state: KeyState;
  children: ReactNode;
  delay?: number;
  still?: boolean;
  size?: "sm" | "md" | "lg";
  rotate?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const sizes = {
    sm: "px-2.5 py-1 text-[12.5px] rounded-[8px] border-2",
    md: "px-3.5 py-1.5 text-[15px] rounded-[10px] border-[2.5px]",
    lg: "px-5 py-2.5 text-[24px] rounded-[14px] border-[3px] tracking-[-0.02em]",
  };
  const quiet = still || reduce;
  return (
    <motion.span
      className={`inline-flex items-center gap-1.5 bg-transparent font-display leading-none font-semibold whitespace-nowrap mix-blend-multiply ${SELLO[state]} ${sizes[size]} ${className}`}
      style={{ boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.6)" }}
      initial={quiet ? { rotate, opacity: 0.92 } : { scale: 2.2, opacity: 0, rotate: rotate - 12 }}
      animate={{ scale: 1, opacity: 0.92, rotate }}
      transition={quiet ? { duration: 0 } : { delay, duration: 0.42, ease: easeSalida }}
    >
      {children}
    </motion.span>
  );
}
