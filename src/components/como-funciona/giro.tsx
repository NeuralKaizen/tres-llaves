"use client";

import { ArrowUpRight, Check } from "lucide-react";
import { useMotionValueEvent, useScroll } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";

import { useGiros } from "@/lib/giros/flujo";
import { money } from "@/lib/llaves";
import { container, sectionTitle } from "@/lib/ui";

/** Lo que se revisa justo antes de girar, en el orden en que pasa (src/lib/giros/revisar.ts). */
const REVISION = [
  { titulo: "La factura sigue viva en la DIAN", texto: "Se consulta otra vez por su CUFE, porque entre la factura y el giro pueden pasar días." },
  { titulo: "Una factura se gira una sola vez", texto: "Si ya salió plata por esa factura en otro pago, no sale de nuevo." },
  { titulo: "La plata va a su dueño de hoy", texto: "Si el proveedor vendió o endosó la factura, se le paga a quien la tiene." },
  { titulo: "Si quien compra la reclamó, se retiene", texto: "Un reclamo en la DIAN detiene el giro hasta que lo decida una persona." },
  { titulo: "Se gira lo que llegó", texto: "Si la junta confirmó menos de lo pactado, sale solo lo que llegó." },
  { titulo: "Queda sellado en la bitácora", texto: "Cada giro guarda la huella del anterior: cambiar un monto viejo rompe la cadena." },
];

/**
 * Un paso de la revisión: se marca cuando el scroll lo pasa por la mitad de la pantalla, y se desmarca al volver.
 * Se mide por posición y no por visibilidad, para que un salto de scroll no deje pasos sin marcar.
 */
function Paso({ index, titulo, texto }: { index: number; titulo: string; texto: string }) {
  const ref = useRef<HTMLLIElement>(null);
  const [visto, setVisto] = useState(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 62%", "start 52%"] });
  useMotionValueEvent(scrollYProgress, "change", (value) => setVisto(value >= 1));
  return (
    <li ref={ref} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-5 py-7">
      <span
        aria-hidden
        className={`grid size-11 place-items-center rounded-full transition-colors duration-500 ${visto ? "bg-bosque-200 text-bosque-950" : "bg-white/8 text-white/50 ring-1 ring-white/15"}`}
      >
        {visto ? <Check className="size-5" /> : <span className="num text-[14px] font-semibold">{index + 1}</span>}
      </span>
      <div>
        <p className={`font-display text-[24px] leading-tight font-semibold tracking-[-0.025em] transition-colors duration-500 ${visto ? "text-white" : "text-white/55"}`}>{titulo}</p>
        <p className="mt-2 max-w-[34rem] text-[16px] leading-relaxed text-white/60">{texto}</p>
      </div>
    </li>
  );
}

/**
 * Lo que pasa cuando giran las tres llaves: la plata todavía no sale. La plataforma revisa todo otra vez y cada paso se
 * marca al bajar. Termina en un giro real de la demo.
 */
export function ElGiro() {
  const { giros } = useGiros("terremoto-2026");
  const ejemplo = giros.find((giro) => giro.state === "pagado");
  return (
    <section id="el-giro" aria-labelledby="giro-titulo" data-fondo="oscuro" className="bg-bosque-950 text-white">
      <div className={`${container} grid gap-14 py-28 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-24 lg:py-36`}>
        <div className="lg:sticky lg:top-32 lg:self-start">
          <h2 id="giro-titulo" className={sectionTitle.replace("text-tinta", "text-white")}>
            Cuando giran las tres, la plata todavía no sale
          </h2>
          <p className="mt-4 text-[clamp(1.05rem,1.35vw,1.25rem)] leading-[1.55] text-white/65">
            Justo antes de girar, la plataforma revisa todo otra vez. Si algo no cuadra, el giro se retiene y lo decide una persona; la plata sigue en la caja.
          </p>
          {ejemplo ? (
            <Link
              href={`/emergencias/${ejemplo.emergencia}/pagos/${ejemplo.folio}`}
              className="group mt-10 block rounded-[20px] bg-white/[0.07] p-5 ring-1 ring-white/12 transition-colors hover:bg-white/[0.12]"
            >
              <span className="flex items-center justify-between gap-3 text-[13.5px] font-semibold text-bosque-200">
                Un giro de la demo, {ejemplo.folio}
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
              </span>
              <span className="num mt-2 block font-display text-[30px] leading-none font-semibold tracking-[-0.04em]">{money(ejemplo.amount)}</span>
              <span className="mt-2 block text-[15px] leading-snug text-white/70">Para {ejemplo.payee.name}, después de pasar por esta revisión.</span>
            </Link>
          ) : null}
        </div>
        <ol className="divide-y divide-white/10 border-y border-white/10">
          {REVISION.map((paso, index) => (
            <Paso key={paso.titulo} index={index} titulo={paso.titulo} texto={paso.texto} />
          ))}
        </ol>
      </div>
    </section>
  );
}
