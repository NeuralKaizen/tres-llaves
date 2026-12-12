import { KeyRound, MessageSquareText, PackageCheck, ShieldCheck, type LucideIcon } from "lucide-react";
import Image from "next/image";

import { ConfirmForm } from "@/components/recibidos/confirm-form";

const facts: { icon: LucideIcon; text: string }[] = [
  { icon: KeyRound, text: "La tercera llave del pago" },
  { icon: MessageSquareText, text: "Por internet o SMS" },
  { icon: ShieldCheck, text: "Sin datos personales" },
];

/** Cabecera con foto: el título a la izquierda y la constancia de recibido en vidrio a la derecha. En el celular van una debajo de la otra. */
export function RecibidosHero() {
  return (
    <section
      aria-labelledby="recibidos-titulo"
      className="relative -mx-2 overflow-hidden rounded-[28px] bg-bosque-950 text-white sm:mx-0"
    >
      <div className="absolute inset-x-0 top-0 h-[27rem] sm:h-[32rem] lg:inset-y-0 lg:h-auto">
        <Image
          src="/fotos/descarga.jpg"
          alt="Voluntarios descargan cajas de ayuda de un camión"
          fill
          sizes="(min-width: 1280px) 1240px, 100vw"
          loading="eager"
          fetchPriority="high"
          className="object-cover object-[28%_30%]"
        />
        {/* Velo: en el celular la foto se funde con el fondo; en escritorio oscurece abajo y a la izquierda */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(to_top,var(--color-bosque-950)_4%,rgb(6_39_36/0.7)_45%,rgb(6_39_36/0.2))] lg:bg-[linear-gradient(to_top,rgb(6_39_36/0.92),rgb(6_39_36/0.3)_60%,rgb(6_39_36/0.1)),linear-gradient(to_right,rgb(6_39_36/0.7),rgb(6_39_36/0.15)_65%)]"
        />
      </div>

      <p className="absolute top-5 right-5 max-w-[15rem] text-right text-[11px] leading-snug text-white/60 sm:top-6 sm:right-7 lg:top-auto lg:right-4 lg:bottom-12 lg:max-w-none lg:rotate-180 lg:text-left lg:[writing-mode:vertical-rl]">
        Foto: A1C James Salellas, U.S. Air Force. Dominio público
      </p>

      <div className="relative grid gap-8 px-4 pt-48 pb-4 sm:px-8 sm:pt-60 sm:pb-8 lg:min-h-[44rem] lg:grid-cols-[minmax(0,1fr)_25.5rem] lg:items-end lg:gap-12 lg:p-12">
        <div className="px-1 sm:px-0 lg:pb-2">
          <p className="inline-flex h-9 items-center gap-2 rounded-full bg-white/10 px-3.5 text-[12px] font-semibold tracking-[0.14em] text-white uppercase ring-1 ring-white/20 backdrop-blur-md ring-inset">
            <PackageCheck className="size-4 text-maiz-400" aria-hidden />
            Recibidos
          </p>
          <h1
            id="recibidos-titulo"
            className="mt-5 max-w-[13ch] font-display text-[clamp(2.6rem,6vw,5rem)] leading-[0.96] font-semibold tracking-[-0.045em]"
          >
            ¿Te llegó una entrega? Confírmala aquí
          </h1>
          <p className="mt-5 max-w-[34rem] text-[1.0625rem] leading-relaxed text-white/80 md:text-lg">
            Al proveedor se le paga solo después de que confirmes lo que llegó a tu comunidad.
          </p>
          <ul className="mt-6 hidden flex-wrap gap-2 sm:flex">
            {facts.map(({ icon: Icon, text }) => (
              <li
                key={text}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-white/12 px-4 text-[14px] font-medium text-white ring-1 ring-white/20 backdrop-blur-md ring-inset"
              >
                <Icon className="size-4 text-maiz-400" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </div>

        <ConfirmForm />
      </div>
    </section>
  );
}
