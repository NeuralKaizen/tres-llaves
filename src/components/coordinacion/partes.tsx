"use client";

import { ArrowRight, ArrowUpRight, Check, Lock, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { RUBRO_ICONS } from "@/components/rubro-icon";
import { toneOfLog } from "@/lib/coordinacion";
import { dateLong, type RubroId } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { button, container, dot, field, lead as leadClass, sectionTitle } from "@/lib/ui";

/** Un enlace secundario a la página que amplía una sección. */
export function SeeAll({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={button({ variant: "secondary", size: "sm" })}>
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/* ---------- Capítulos ---------- */

const TONOS = {
  papel: "bg-papel shadow-[0_0_0_100vmax_var(--color-papel)]",
  blanco: "bg-white shadow-[0_0_0_100vmax_var(--color-white)]",
  piedra: "bg-piedra shadow-[0_0_0_100vmax_var(--color-piedra)]",
  noche: "bg-noche text-white shadow-[0_0_0_100vmax_var(--color-noche)]",
} as const;

export type Tono = keyof typeof TONOS;

/**
 * Un capítulo de la página: una franja a todo el ancho con su fondo, su título que dice la idea y su contenido.
 * Rompe el ancho del panel para que cada capítulo se lea como una pieza aparte. `last` se come el aire del final.
 */
export function Capitulo({
  id,
  tono = "papel",
  title,
  lead,
  action,
  children,
  last = false,
  compact = false,
  className = "",
}: {
  id: string;
  tono?: Tono;
  title: string;
  lead?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  last?: boolean;
  /** Menos aire arriba y abajo, para un capítulo corto como un buscador. */
  compact?: boolean;
  className?: string;
}) {
  const dark = tono === "noche";
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className={`-mx-4 [clip-path:inset(0_-100vmax)] sm:-mx-6 lg:-mx-10 scroll-mt-32 ${TONOS[tono]} ${last ? "-mb-24" : ""}`}>
      <div className={`${container} ${compact ? "py-12 lg:py-16" : "py-16 lg:py-24"} ${className}`}>
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div className="max-w-[42rem]">
            <h2 id={`${id}-titulo`} className={dark ? sectionTitle.replace("text-tinta", "text-white") : sectionTitle}>
              {title}
            </h2>
            {lead ? <p className={`mt-3 ${dark ? "text-[clamp(1.05rem,1.35vw,1.25rem)] leading-[1.55] text-white/65" : leadClass}`}>{lead}</p> : null}
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

/** El ícono de un rubro en su baldosa de piedra. */
export function RubroTile({ rubro, className = "size-11", bg = "bg-piedra" }: { rubro: RubroId; className?: string; bg?: string }) {
  const Icon = RUBRO_ICONS[rubro];
  return (
    <span className={`grid shrink-0 place-items-center rounded-2xl text-tinta ${bg} ${className}`} aria-hidden>
      <Icon className="size-5" strokeWidth={1.8} />
    </span>
  );
}

/** Un campo de texto largo con el mismo aspecto de los demás campos. */
export const area = `${field.replace("h-12 ", "")} min-h-[6.5rem] resize-y py-3 leading-relaxed`;

/* ---------- Lo que acabas de hacer ---------- */

export interface Hecho {
  id: string;
  /** ok: algo avanzó (giró, se liberó, se guardó). neutral: algo se detuvo o se devolvió. */
  tone: "ok" | "neutral";
  text: string;
  href?: string;
  hrefLabel?: string;
}

/** Los avisos de lo que acabas de hacer, con el mismo verbo del botón. Se cierran a mano. */
export function Avisos({ items, onClose, dark = false }: { items: Hecho[]; onClose: (id: string) => void; dark?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {items.map((item) => (
        <motion.div
          key={item.id}
          role="status"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -10, height: 0 }}
          animate={{ opacity: 1, y: 0, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.5, ease: easeSalida }}
          className="overflow-hidden"
        >
          <div
            className={`mb-4 flex items-start gap-4 rounded-[20px] px-6 py-5 ${
              dark ? (item.tone === "ok" ? "bg-bosque-900 text-white" : "bg-white/10 text-white") : item.tone === "ok" ? "bg-bosque-50" : "bg-piedra"
            }`}
          >
            <span
              className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${
                item.tone === "ok" ? (dark ? "bg-bosque-600 text-white" : "bg-bosque-700 text-white") : dark ? "bg-white/15 text-white" : "bg-white text-niebla"
              }`}
              aria-hidden
            >
              {item.tone === "ok" ? <Check className="size-4" strokeWidth={2.6} /> : <X className="size-4" strokeWidth={2.6} />}
            </span>
            <p className={`min-w-0 flex-1 text-[16px] leading-snug ${dark ? "text-white" : "text-tinta"}`}>
              {item.text}
              {item.href ? (
                <>
                  {" "}
                  <Link
                    href={item.href}
                    className={`inline-flex items-center gap-1 font-semibold underline underline-offset-4 ${dark ? "decoration-white/40 hover:decoration-white" : "decoration-humo hover:decoration-tinta"}`}
                  >
                    {item.hrefLabel ?? "Ver"}
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </Link>
                </>
              ) : null}
            </p>
            <button
              type="button"
              onClick={() => onClose(item.id)}
              className={`grid size-8 shrink-0 place-items-center rounded-full transition-colors ${dark ? "text-white/60 hover:bg-white/10 hover:text-white" : "text-niebla hover:bg-white/70 hover:text-tinta"}`}
              aria-label="Cerrar el aviso"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </motion.div>
      ))}
    </AnimatePresence>
  );
}

/** Los avisos de una página: agregar uno nuevo arriba y cerrar. */
export function useAvisos() {
  const [items, setItems] = useState<Hecho[]>([]);
  return {
    items,
    add: (item: Omit<Hecho, "id">) => setItems((current) => [{ ...item, id: `${Date.now()}-${current.length}` }, ...current]),
    close: (id: string) => setItems((current) => current.filter((item) => item.id !== id)),
  };
}

/* ---------- Bitácora ---------- */

/** El punto de una línea de la bitácora en la línea de tiempo: con color solo si giró o se frenó algo. */
export function LogDot({ what, ring = "ring-white" }: { what: string; ring?: string }) {
  const tone = toneOfLog(what);
  return <span className={`block size-3.5 shrink-0 rounded-full ring-4 ${ring} ${tone === "neutral" ? "bg-humo" : dot[tone]}`} aria-hidden />;
}

/* ---------- Emergencia cerrada ---------- */

/** Una línea discreta: esta emergencia se cerró y todo está en solo lectura. */
export function SoloLectura({ end }: { end?: string }) {
  return (
    <p className="flex items-center gap-3 border-y border-linea py-5 text-[15px] text-niebla">
      <Lock className="size-4 shrink-0 text-tinta" aria-hidden />
      <span>
        <span className="font-semibold text-tinta">Solo lectura.</span> La emergencia se cerró{end ? ` el ${dateLong(end)}` : ""}: puedes revisar todo,
        pero ya no se decide nada.
      </span>
    </p>
  );
}

/** Lo que ya está al día: una línea con un visto, sin sección propia. */
export function AlDia({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="divide-y divide-linea border-y border-linea">
      {items.map((text) => (
        <li key={text} className="flex items-center gap-3 py-4 text-[15.5px] text-tinta">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-bosque-50 text-bosque-700" aria-hidden>
            <Check className="size-3.5" strokeWidth={2.6} />
          </span>
          {text}
        </li>
      ))}
    </ul>
  );
}
