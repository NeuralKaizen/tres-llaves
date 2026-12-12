import { EyeOff, Fingerprint, Scale, type LucideIcon } from "lucide-react";

import { darkCard } from "@/lib/ui";

const points: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: EyeOff,
    title: "No publicamos datos personales",
    body: "Ves montos, rubros, proveedores y entregas. Nunca el nombre, la cédula ni la dirección de quien recibe.",
  },
  {
    icon: Fingerprint,
    title: "Cada persona cuenta una vez",
    body: "Para que nadie reciba doble, la cédula se guarda como una huella cifrada. Esa huella no se muestra y no deja ver el número.",
  },
  {
    icon: Scale,
    title: "Lo pide la ley",
    body: "Así lo exige la Ley 1581 de 2012 de protección de datos personales.",
  },
];

export function PrivacyNote() {
  return (
    <section aria-labelledby="privacidad-titulo" className={`${darkCard} mt-20 p-6 sm:mt-24 sm:p-10`}>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)] lg:gap-12">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.14em] text-maiz-400 uppercase">Tu información</p>
          <h2
            id="privacidad-titulo"
            className="mt-3 font-display text-[clamp(1.6rem,2.6vw,2.1rem)] leading-[1.05] font-semibold tracking-[-0.03em]"
          >
            Cómo se cuida tu información
          </h2>
        </div>
        <ul className="grid gap-6 sm:grid-cols-3 sm:gap-5">
          {points.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4 sm:block">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/10 text-maiz-400 ring-1 ring-white/15 ring-inset">
                <Icon className="size-5" strokeWidth={1.9} aria-hidden />
              </span>
              <div>
                <p className="font-display text-[17px] font-semibold tracking-[-0.02em] sm:mt-4">{title}</p>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-white/70">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
