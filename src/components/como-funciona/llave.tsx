import type { ReactNode } from "react";

import { container } from "@/lib/ui";

type Tono = "blanco" | "piedra" | "papel";

const FONDO: Record<Tono, string> = { blanco: "bg-white", piedra: "bg-piedra", papel: "" };

/**
 * Un capítulo de Cómo funciona: una llave con su nombre grande, quién la gira, la regla en una frase y, debajo, la
 * prueba para girarla. Cada llave tiene su fondo.
 */
export function Llave({ id, tono, nombre, quien, texto, children }: { id: string; tono: Tono; nombre: string; quien: string; texto: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className={`scroll-mt-24 ${FONDO[tono]}`}>
      <div className={`${container} py-24 lg:py-32`}>
        <div className="grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-end">
          <div>
            <p className="text-[15px] font-medium text-niebla">{quien}</p>
            <h2 id={`${id}-titulo`} className="mt-3 font-display text-[clamp(3.6rem,7vw,6.5rem)] leading-[0.9] font-semibold tracking-[-0.05em] text-tinta">
              {nombre}
            </h2>
          </div>
          <p className="max-w-[42rem] text-[clamp(1.05rem,1.35vw,1.25rem)] leading-[1.55] text-niebla">{texto}</p>
        </div>
        <div className="mt-14 lg:mt-16">{children}</div>
      </div>
    </section>
  );
}
