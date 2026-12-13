"use client";

import { useScroll } from "motion/react";
import { useRef, type ReactNode } from "react";

import { Carrusel } from "./carrusel";

/**
 * El carrusel queda fijo detrás y la hoja que sigue sube sobre él con su borde redondeado. `cover` le dice al carrusel
 * cuánto ha subido la hoja (de 0 a 1), para que la foto se acerque y se oscurezca mientras lo tapa.
 */
export function Portada({ children }: { children: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: sheet, offset: ["start end", "start start"] });
  return (
    <div className="relative">
      <div className="sticky top-0 h-svh">
        <Carrusel cover={scrollYProgress} />
      </div>
      <div ref={sheet} className="relative z-10 overflow-clip rounded-t-[44px] bg-papel shadow-[0_-40px_90px_-30px_rgba(0,0,0,0.55)]">
        {children}
      </div>
    </div>
  );
}
