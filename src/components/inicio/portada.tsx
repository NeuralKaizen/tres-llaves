"use client";

import { ArrowUpRight, MapPin } from "lucide-react";
import Link from "next/link";

import { Foto } from "@/components/base/foto";
import { Rise, WordReveal } from "@/components/motion/reveal";
import { StatusDot, statusText } from "@/components/shell/emergencia-band";
import { EMERGENCIAS } from "@/lib/datos";
import { useDemo } from "@/lib/demo";
import { money, percent } from "@/lib/llaves";
import { button, container, display } from "@/lib/ui";
import { vistaOf } from "@/lib/vista";

/**
 * La portada: la promesa en una frase y, abajo, las emergencias que se están siguiendo. Desde el primer pantallazo
 * cualquiera sabe dónde meterse.
 */
export function Portada() {
  const demo = useDemo();
  const views = EMERGENCIAS.map((emergencia) => vistaOf(emergencia.id, demo));

  return (
    <section className="relative isolate flex min-h-svh flex-col overflow-hidden bg-noche text-white">
      <Foto id="rio-2" priority className="-z-10" imgClassName="animate-ken-burns" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-black/80 via-black/45 to-black/5" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/10 to-black/45" />

      <div className={`${container} flex flex-1 flex-col justify-center pt-36 pb-14`}>
        <WordReveal as="h1" when="mount" text="Ningún peso sale sin sus tres llaves" className={`${display} max-w-[11ch]`} />
        <Rise when="mount" delay={0.35}>
          <p className="mt-7 max-w-[35rem] text-[19px] leading-relaxed text-white/85">
            Sigue el gasto de cada emergencia, de lo que pidió el municipio a lo que llegó. Un pago solo se gira cuando tiene cupo en su
            rubro, una factura que cuadra y la confirmación de la comunidad que lo recibió.
          </p>
        </Rise>
        <Rise when="mount" delay={0.5}>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/emergencias/terremoto-2026" className={button({ variant: "light", size: "lg" })}>
              Seguir el terremoto
            </Link>
            <Link href="/emergencias/terremoto-2026/mapa" className={button({ variant: "outlineLight", size: "lg" })}>
              <MapPin className="size-4" aria-hidden />
              Ver el mapa
            </Link>
            <Link href="#como-funciona" className={button({ variant: "outlineLight", size: "lg" })}>
              Cómo funciona
            </Link>
          </div>
        </Rise>
      </div>

      <div className={`${container} pb-10`}>
        <Rise when="mount" delay={0.65}>
          <nav aria-label="Emergencias" className="grid overflow-hidden rounded-[28px] bg-black/30 ring-1 ring-white/15 backdrop-blur-xl md:grid-cols-3">
            {views.map((view, index) => {
              const { emergencia, totales } = view;
              const closed = emergencia.status === "cerrada";
              const share = totales.comprometido > 0 ? totales.girado / totales.comprometido : 0;
              return (
                <Link
                  key={emergencia.id}
                  href={`/emergencias/${emergencia.id}`}
                  className={`group flex flex-col gap-5 p-7 transition-colors duration-300 hover:bg-white/10 ${index > 0 ? "border-t border-white/15 md:border-t-0 md:border-l" : ""}`}
                >
                  <span className="flex items-start justify-between gap-4">
                    <span className="flex items-center gap-3">
                      <StatusDot emergencia={emergencia} light />
                      <span>
                        <span className="block text-[18px] font-semibold tracking-[-0.015em]">{emergencia.name}</span>
                        <span className="block text-[14px] text-white/65">
                          {statusText(emergencia)}, {emergencia.place}
                        </span>
                      </span>
                    </span>
                    <ArrowUpRight className="size-5 shrink-0 text-white/50 transition-colors group-hover:text-white" aria-hidden />
                  </span>
                  <span>
                    <span className="flex items-baseline justify-between gap-3 text-[14px] text-white/70">
                      <span>
                        <span className="num font-display text-[24px] font-semibold tracking-[-0.03em] text-white">{money(totales.girado)}</span> girados
                      </span>
                      <span className="num">de {money(totales.comprometido)}</span>
                    </span>
                    <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden>
                      <span className="block h-full rounded-full bg-white" style={{ width: `${share * 100}%` }} />
                    </span>
                    <span className="mt-3 block text-[13.5px] text-white/65">
                      {closed
                        ? `Cerrada con calificación de ${view.calificacion.nota.toLocaleString("es-CO")} de 5`
                        : totales.frenado > 0
                          ? `${money(totales.frenado)} frenados antes de salir`
                          : `${percent(totales.asignado, totales.comprometido)} % ya tiene compra asignada`}
                    </span>
                  </span>
                </Link>
              );
            })}
          </nav>
        </Rise>
      </div>
    </section>
  );
}
