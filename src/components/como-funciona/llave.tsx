import type { ReactNode } from "react";

import { Foto } from "@/components/base/foto";
import { container } from "@/lib/ui";

type Tono = "blanco" | "piedra" | "papel";

const FONDO: Record<Tono, string> = { blanco: "bg-white", piedra: "bg-piedra", papel: "" };

/** El nombre de una llave, grande. En blanco cuando va sobre una foto. */
export function NombreLlave({ id, nombre, quien, claro = false }: { id: string; nombre: string; quien: string; claro?: boolean }) {
  return (
    <div>
      <p className={`text-[15px] font-medium ${claro ? "text-white/80" : "text-niebla"}`}>{quien}</p>
      <h2 id={`${id}-titulo`} className={`mt-3 font-display text-[clamp(3.6rem,7vw,6.5rem)] leading-[0.9] font-semibold tracking-[-0.05em] ${claro ? "text-white" : "text-tinta"}`}>
        {nombre}
      </h2>
    </div>
  );
}

/**
 * Un capítulo de Cómo funciona: una llave con su nombre grande, quién la gira, la regla en una frase y, debajo, la
 * prueba para girarla. Con `foto`, el nombre y la regla van sobre una foto real del momento en que se gira la llave.
 */
export function Llave({
  id,
  tono,
  nombre,
  quien,
  texto,
  foto,
  children,
}: {
  id: string;
  tono: Tono;
  nombre: string;
  quien: string;
  texto: string;
  foto?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className={`scroll-mt-24 ${FONDO[tono]}`}>
      <div className={`${container} py-24 lg:py-32`}>
        {foto ? (
          <div className="relative isolate flex min-h-[28rem] flex-col justify-end overflow-hidden rounded-[36px] bg-noche p-8 md:p-12">
            <Foto id={foto} sizes="(min-width: 1280px) 1280px, 100vw" className="-z-10" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-black/80 via-black/45 to-black/0" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/50 to-transparent" />
            <NombreLlave id={id} nombre={nombre} quien={quien} claro />
            <p className="mt-5 max-w-[36rem] text-[clamp(1rem,1.25vw,1.15rem)] leading-[1.55] text-white/85">{texto}</p>
          </div>
        ) : (
          <div className="grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-end">
            <NombreLlave id={id} nombre={nombre} quien={quien} />
            <p className="max-w-[42rem] text-[clamp(1.05rem,1.35vw,1.25rem)] leading-[1.55] text-niebla">{texto}</p>
          </div>
        )}
        <div className="mt-14 lg:mt-16">{children}</div>
      </div>
    </section>
  );
}
