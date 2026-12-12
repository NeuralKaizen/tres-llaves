"use client";

import { animate, motion, useInView, useReducedMotion, type Variants } from "motion/react";
import { Fragment, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

import { easeSalida } from "@/lib/motion";

const noop = () => () => {};
/** Falso en el servidor y durante la hidratación; verdadero después. */
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

const line: Variants = {
  hidden: {},
  show: (delay: number) => ({ transition: { staggerChildren: 0.05, delayChildren: delay } }),
};

const word: Variants = {
  hidden: { y: "108%", rotate: 4 },
  show: { y: "0%", rotate: 0, transition: { duration: 1, ease: easeSalida } },
};

/**
 * Titular que entra palabra por palabra, cada una subiendo desde debajo de su propia línea.
 * `when="mount"` anima al cargar (héroes); `when="view"` cuando el titular entra en pantalla.
 */
export function WordReveal({
  id,
  text,
  as: Tag = "h2",
  className,
  delay = 0,
  when = "view",
}: {
  id?: string;
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  delay?: number;
  when?: "mount" | "view";
}) {
  // `useReducedMotion` ya da verdadero en el primer render del navegador y el servidor no lo sabe: si se cambia
  // de árbol ahí, la hidratación falla en los equipos con "reducir animaciones" (en Windows, "Efectos de animación"
  // apagado). Se espera a hidratar para cambiar al texto quieto.
  const hydrated = useHydrated();
  const reduce = useReducedMotion() && hydrated;
  if (reduce)
    return (
      <Tag id={id} className={className}>
        {text}
      </Tag>
    );
  const trigger = when === "mount" ? { animate: "show" } : { whileInView: "show", viewport: { once: true, margin: "0px 0px -12% 0px" } };
  const MotionTag = motion[Tag];
  return (
    <MotionTag id={id} className={className} aria-label={text} variants={line} custom={delay} initial="hidden" {...trigger}>
      {text.split(" ").map((piece, index) => (
        <Fragment key={index}>
          <span aria-hidden className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-bottom">
            <motion.span variants={word} className="inline-block origin-bottom-left">
              {piece}
            </motion.span>
          </span>{" "}
        </Fragment>
      ))}
    </MotionTag>
  );
}

/** Bloque que sube y se enfoca al entrar en pantalla. Para párrafos y botones que acompañan un titular. */
export function Rise({
  children,
  className,
  delay = 0,
  when = "view",
  y = 22,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  when?: "mount" | "view";
  y?: number;
}) {
  // Igual que en WordReveal: el primer render del navegador tiene que coincidir con el del servidor.
  const hydrated = useHydrated();
  const reduce = useReducedMotion() && hydrated;
  const hidden = reduce ? { opacity: 0 } : { opacity: 0, y, filter: "blur(8px)" };
  const shown = { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.9, delay, ease: easeSalida } };
  const trigger = when === "mount" ? { animate: shown } : { whileInView: shown, viewport: { once: true, margin: "0px 0px -10% 0px" } };
  return (
    <motion.div className={className} initial={hidden} {...trigger}>
      {children}
    </motion.div>
  );
}

/**
 * Número que cuenta hasta su valor cuando entra en pantalla, y que después cuenta desde el valor anterior
 * cada vez que cambia (así se ve moverse el tablero cuando entra o sale plata).
 */
export function CountUp({
  value,
  format,
  className,
  from = 0,
  duration = 1.4,
}: {
  value: number;
  format: (value: number) => string;
  className?: string;
  from?: number;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });
  const reduce = useReducedMotion();
  const shown = useRef<number | null>(null);
  const formatRef = useRef(format);
  useEffect(() => {
    formatRef.current = format;
  });

  useEffect(() => {
    const node = ref.current;
    if (!node || !seen) return;
    const start = shown.current ?? from;
    if (reduce || start === value) {
      node.textContent = formatRef.current(value);
      shown.current = value;
      return;
    }
    const controls = animate(start, value, {
      duration: shown.current === null ? duration : 0.9,
      ease: easeSalida,
      onUpdate: (current) => {
        node.textContent = formatRef.current(current);
        shown.current = current;
      },
    });
    return () => controls.stop();
  }, [seen, value, from, duration, reduce]);

  // El número que se mueve es solo visual; lectores de pantalla y el texto de la página ven el valor final
  return (
    <span className={className}>
      <span ref={ref} aria-hidden>
        {format(from)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
