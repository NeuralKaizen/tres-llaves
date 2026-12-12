import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { Foto } from "@/components/base/foto";
import { Section } from "@/components/base/seccion";
import { button, container, rows } from "@/lib/ui";

const DOORS = [
  {
    href: "/aportar",
    title: "Aporta a lo que falta",
    text: "Elige una necesidad concreta de un municipio. Tu aporte entra a la caja con un código para que sigas en qué se gasta.",
  },
  {
    href: "/entrar?cuenta=empresa-nueva&siguiente=/proveedor/empresa",
    title: "Vende a la emergencia",
    text: "Inscribe tu empresa y postúlate a las convocatorias abiertas. Tu tope depende de cuándo te inscribas.",
  },
  {
    href: "/entrar",
    title: "¿Coordinas o compras?",
    text: "Entra a tu panel para fijar topes, publicar compras, firmar cupos y decidir los pagos frenados.",
  },
];

/** Lo que puede hacer cualquiera, con o sin cuenta. */
export function Participa() {
  return (
    <div className={`${container} pt-12 lg:pt-16`}>
    <Section
      id="participa"
      title="La emergencia también es tuya"
      lead="No hace falta cuenta para seguir la plata, aportar o confirmar lo que llegó a tu barrio."
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
        <div className="relative isolate flex min-h-[34rem] flex-col justify-end overflow-hidden rounded-[32px] bg-noche p-9 text-white">
          <Foto id="comunidad" sizes="(min-width: 1024px) 55vw, 100vw" className="-z-10" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
          <h3 className="max-w-[16ch] font-display text-[40px] leading-[1.02] font-semibold tracking-[-0.035em]">¿Te llegó una entrega?</h3>
          <p className="mt-4 max-w-[30rem] text-[17px] leading-relaxed text-white/85">
            Si eres de la junta de acción comunal, confírmala con el código que te llegó por SMS. Sin tu confirmación, el pago no sale.
          </p>
          <div className="mt-7">
            <Link href="/confirmar" className={button({ variant: "light", size: "lg" })}>
              Confirmar una entrega
            </Link>
          </div>
        </div>
        <ul className={`${rows} self-center`}>
          {DOORS.map((door) => (
            <li key={door.href}>
              <Link href={door.href} className="group flex items-start justify-between gap-6 py-8">
                <span>
                  <span className="block font-display text-[26px] font-semibold tracking-[-0.03em] text-tinta">{door.title}</span>
                  <span className="mt-2 block max-w-[28rem] text-[16px] leading-relaxed text-niebla">{door.text}</span>
                </span>
                <ArrowUpRight className="mt-2 size-6 shrink-0 text-humo transition-colors group-hover:text-tinta" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Section>
    </div>
  );
}
