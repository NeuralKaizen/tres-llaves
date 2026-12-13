"use client";

// Piezas que comparten las páginas públicas de una emergencia: capítulos a todo el ancho, barras que se
// llenan con su dato y datos con etiqueta.

import { ArrowRight } from "lucide-react";
import { useInView } from "motion/react";
import Link from "next/link";
import { useRef, useSyncExternalStore, type ReactNode } from "react";

import { button, container, lead as leadClass, sectionTitle } from "@/lib/ui";

/** Un enlace secundario con flecha, como "Ver todos los pagos". */
export function SeeAll({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={button({ variant: "secondary", size: "sm" })}>
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

const noop = () => () => {};

/** Si ya se leyó el estado de la demo en este navegador (en el servidor y en el primer render, no). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/* ---------- Capítulos ---------- */

/**
 * Para la raíz de una página que termina en una franja: el pie trae su propio margen de arriba (`mt-24`), que dejaría
 * una tira de papel entre la última franja y el pie. Esto lo compensa; la franja ya trae su aire por dentro.
 */
export const HASTA_EL_PIE = "-mb-24";

export type Tono = "papel" | "blanco" | "piedra" | "noche";

const BG: Record<Tono, string> = { papel: "", blanco: "bg-white", piedra: "bg-piedra", noche: "bg-noche text-white" };

/**
 * Un capítulo de la página: una franja a todo el ancho con su propio fondo, un título que dice la idea y su
 * contenido. Cada capítulo cambia de fondo para que la página se lea por partes.
 */
export function Capitulo({
  id,
  tone = "papel",
  title,
  lead,
  action,
  children,
}: {
  id: string;
  tone?: Tono;
  title: string;
  lead?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  const dark = tone === "noche";
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className={`scroll-mt-36 ${BG[tone]}`}>
      <div className={`${container} py-20 lg:py-28`}>
        <div className="mb-12 flex flex-wrap items-end justify-between gap-x-10 gap-y-6 lg:mb-14">
          <div className="max-w-[44rem]">
            <h2 id={`${id}-titulo`} className={dark ? sectionTitle.replace("text-tinta", "text-white") : sectionTitle}>
              {title}
            </h2>
            {lead ? (
              <p className={`mt-3 ${dark ? "text-[clamp(1.05rem,1.35vw,1.25rem)] leading-[1.55] text-white/65" : leadClass}`}>{lead}</p>
            ) : null}
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

/* ---------- Barras ---------- */

export interface Segmento {
  id: string;
  value: number;
  /** Clase del color del tramo. */
  className: string;
  label: string;
  /** Texto dentro del tramo, si cabe. */
  inside?: ReactNode;
}

/**
 * Una barra de lado a lado partida en tramos. `total` es lo que vale la barra entera; lo que no llenan los
 * tramos queda en el fondo (`track`). Con `grow`, los tramos se llenan cuando la barra entra en pantalla; y si
 * un dato cambia por algo que hizo alguien, el tramo se acomoda despacio.
 */
export function Barra({
  segments,
  total,
  className = "h-3 rounded-full",
  track = "bg-piedra",
  gap = "border-papel",
  grow = false,
  label,
  rotulo = "corto",
}: {
  segments: Segmento[];
  total: number;
  /** Alto y esquinas de la barra. */
  className?: string;
  track?: string;
  /** Color de la línea que separa los tramos: el del fondo donde va la barra. */
  gap?: string;
  grow?: boolean;
  label?: string;
  /** Qué tan largo es el rótulo de adentro de los tramos: uno corto (un porcentaje) cabe en un tramo más angosto. */
  rotulo?: "corto" | "largo";
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -12% 0px" });
  const whole = Math.max(total, 1e-9);
  const shown = !grow || seen;
  return (
    <span
      ref={ref}
      className={`flex w-full overflow-hidden ${track} ${className}`}
      role="img"
      aria-label={label ?? segments.map((segment) => segment.label).join(", ")}
    >
      {segments.map((segment, index) =>
        segment.value > 0 ? (
          <span
            key={segment.id}
            className={`@container flex h-full min-w-0 items-center overflow-hidden transition-[width] duration-[1100ms] ease-[var(--ease-salida)] ${segment.className} ${index > 0 ? `border-l-2 ${gap}` : ""}`}
            style={{ width: shown ? `${Math.min((segment.value / whole) * 100, 100)}%` : "0%", transitionDelay: grow ? `${120 + index * 140}ms` : "0ms" }}
          >
            {/* El rótulo de adentro solo se muestra si el tramo es ancho: en uno angosto (un celular) se partiría o se cortaría */}
            {segment.inside ? <span className={`hidden min-w-0 ${rotulo === "largo" ? "@[9.5rem]:flex" : "@[6rem]:flex"}`}>{segment.inside}</span> : null}
          </span>
        ) : null,
      )}
    </span>
  );
}

/** La leyenda de una barra: punto de color y palabra. */
export function Leyenda({ items, dark = false }: { items: { label: string; className: string }[]; dark?: boolean }) {
  return (
    <ul className={`flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px] ${dark ? "text-white/65" : "text-niebla"}`}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span className={`size-2.5 rounded-full ${item.className}`} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** Un dato con su etiqueta, en línea con otros. */
export function Dato({ label, children, className = "", dark = false }: { label: string; children: ReactNode; className?: string; dark?: boolean }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className={`text-[13.5px] ${dark ? "text-white/55" : "text-niebla"}`}>{label}</dt>
      <dd className={`mt-1 text-[15.5px] leading-snug font-medium ${dark ? "text-white" : "text-tinta"}`}>{children}</dd>
    </div>
  );
}
