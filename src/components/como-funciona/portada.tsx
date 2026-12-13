import { ArrowDown } from "lucide-react";

import { Foto } from "@/components/base/foto";
import { Rise, WordReveal } from "@/components/motion/reveal";
import { container } from "@/lib/ui";

const LLAVES = [
  { id: "llave-cupo", nombre: "Cupo", quien: "Quien compra, con la firma del ordenador del gasto" },
  { id: "llave-datos", nombre: "Datos", quien: "La DIAN y la plataforma revisan la factura" },
  { id: "llave-recibido", nombre: "Recibido", quien: "La junta confirma lo que llegó" },
];

/**
 * La portada de Cómo funciona: una foto real del Pacífico, el arca de tres llaves de las cajas reales y, en vidrio,
 * las tres llaves que se pueden girar más abajo.
 */
export function Portada() {
  return (
    <div className={`${container} pt-6`}>
      <section className="relative isolate flex min-h-[min(84svh,48rem)] flex-col justify-end overflow-hidden rounded-[36px] bg-noche p-8 text-white md:p-12 lg:p-14">
        <Foto id="rio-2" priority className="-z-10" imgClassName="animate-ken-burns" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/35 to-black/10" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-black/60 via-black/10 to-transparent" />
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)] lg:items-end lg:gap-16">
          <div>
            <WordReveal
              as="h1"
              when="mount"
              text="Ningún peso sale sin sus tres llaves"
              className="max-w-[12ch] font-display text-[clamp(3.2rem,6.2vw,5.9rem)] leading-[0.92] font-semibold tracking-[-0.05em]"
            />
            <Rise when="mount" delay={0.35}>
              <p className="mt-7 max-w-[36rem] text-[clamp(1.05rem,1.3vw,1.2rem)] leading-relaxed text-white/85">
                En las cajas reales de la Colonia, la plata se guardaba en un arca de tres llaves, y cada llave la tenía un oficial distinto: nadie abría
                solo. Tres Llaves hace lo mismo con la plata de una emergencia. Aquí puedes girarlas tú.
              </p>
            </Rise>
          </div>
          <Rise when="mount" delay={0.5}>
            <nav aria-label="Las tres llaves" className="rounded-[28px] bg-white/12 p-2.5 ring-1 ring-white/25 backdrop-blur-xl">
              <ol>
                {LLAVES.map((llave) => (
                  <li key={llave.id}>
                    <a href={`#${llave.id}`} className="group flex items-center justify-between gap-4 rounded-[20px] px-4 py-3.5 transition-colors hover:bg-white/12">
                      <span>
                        <span className="block font-display text-[22px] leading-tight font-semibold tracking-[-0.02em]">{llave.nombre}</span>
                        <span className="mt-0.5 block text-[13.5px] leading-snug text-white/70">{llave.quien}</span>
                      </span>
                      <ArrowDown className="size-4 shrink-0 text-white/60 transition-transform duration-300 group-hover:translate-y-0.5 group-hover:text-white" aria-hidden />
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </Rise>
        </div>
      </section>
    </div>
  );
}
