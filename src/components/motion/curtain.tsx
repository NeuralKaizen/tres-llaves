"use client";

import { KeyRound } from "lucide-react";
import { useLenis } from "lenis/react";
import { motion, useReducedMotion, type Variants } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useState, type ComponentProps, type ReactNode } from "react";

import { NAV } from "@/components/brand";
import { easeCortina, easeEntrada, easeSalida } from "@/lib/motion";

/*
 * Telón entre secciones: una hoja verde sube con una llave que gira y el nombre del destino; la ruta cambia por
 * detrás y la hoja sigue hacia arriba para descubrir la página nueva. Es el mismo gesto de las hojas del inicio.
 * La hoja mide más que la pantalla para que sus esquinas redondeadas solo se vean mientras se mueve.
 */

type Phase = "idle" | "cover" | "wait" | "reveal";

const LABELS: Record<string, string> = { "/": "Inicio", ...Object.fromEntries(NAV.map((item) => [item.href, item.label])) };

const CurtainContext = createContext<(href: string) => void>(() => {});

export const useCurtain = () => useContext(CurtainContext);

const sheet: Variants = {
  idle: { y: "110vh", transition: { duration: 0 } },
  cover: { y: "0vh", transition: { duration: 0.62, ease: easeCortina } },
  wait: { y: "0vh" },
  reveal: { y: "-118vh", transition: { duration: 0.85, ease: easeCortina } },
};

const title: Variants = {
  idle: { y: "110%", opacity: 1, transition: { duration: 0 } },
  cover: { y: "0%", opacity: 1, transition: { duration: 0.75, delay: 0.2, ease: easeSalida } },
  wait: { y: "0%" },
  reveal: { y: "-40%", opacity: 0, transition: { duration: 0.35, ease: easeEntrada } },
};

const key: Variants = {
  idle: { rotate: -90, scale: 0.6, opacity: 0, transition: { duration: 0 } },
  cover: { rotate: 0, scale: 1, opacity: 1, transition: { duration: 0.7, delay: 0.18, ease: easeSalida } },
  wait: { rotate: 0, scale: 1, opacity: 1 },
  reveal: { rotate: 0, opacity: 0, transition: { duration: 0.25 } },
};

export function CurtainProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const lenis = useLenis();
  const [phase, setPhase] = useState<Phase>("idle");
  const [label, setLabel] = useState("");
  const [target, setTarget] = useState<string | null>(null);

  const go = useCallback(
    (href: string) => {
      const path = href.split("#")[0] || "/";
      if (path === pathname) {
        if (href.includes("#")) router.push(href);
        else lenis?.scrollTo(0);
        return;
      }
      if (reduce || phase !== "idle") {
        router.push(href);
        return;
      }
      router.prefetch(path);
      setTarget(href);
      setLabel(LABELS[path] ?? "Tres Llaves");
      setPhase("cover");
    },
    [lenis, pathname, phase, reduce, router],
  );

  // La hoja se descubre cuando la ruta nueva ya está pintada debajo.
  const arrived = phase === "wait" && target !== null && pathname === (target.split("#")[0] || "/");
  const shown: Phase = arrived ? "reveal" : phase;

  return (
    <CurtainContext.Provider value={go}>
      {children}
      <motion.div
        aria-hidden
        initial="idle"
        animate={shown}
        variants={sheet}
        onAnimationComplete={(done) => {
          if (done === "cover" && target) {
            lenis?.scrollTo(0, { immediate: true, force: true });
            window.scrollTo(0, 0);
            router.push(target);
            setPhase("wait");
          }
          if (done === "reveal") {
            setTarget(null);
            setPhase("idle");
          }
        }}
        className="pointer-events-none fixed inset-x-0 -top-[4vh] z-[100] flex h-[108vh] items-center justify-center rounded-[48px] bg-bosque-900 text-white will-change-transform"
        style={{ pointerEvents: phase === "idle" ? "none" : "auto" }}
      >
        <div className="flex items-center gap-6">
          <motion.span variants={key} className="grid size-20 place-items-center rounded-[26px] bg-white/10 ring-1 ring-white/15">
            <KeyRound className="size-9 text-maiz-400" strokeWidth={2} />
          </motion.span>
          <span className="overflow-hidden pb-2">
            <motion.span variants={title} className="block font-display text-[clamp(3rem,7vw,6.5rem)] leading-none font-semibold tracking-[-0.045em]">
              {label}
            </motion.span>
          </span>
        </div>
      </motion.div>
    </CurtainContext.Provider>
  );
}

/** Enlace entre secciones con telón. Respeta las teclas para abrir en otra pestaña. */
export function NavLink({ href, onClick, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const go = useCurtain();
  return (
    <Link
      href={href}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        go(href);
      }}
    />
  );
}
