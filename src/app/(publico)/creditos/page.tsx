import type { Metadata } from "next";
import Image from "next/image";

import { PageIntro } from "@/components/base/seccion";
import { FOTOS } from "@/lib/fotos";
import { container, rows } from "@/lib/ui";

export const metadata: Metadata = { title: "Créditos de las fotos" };

export default function Page() {
  return (
    <div className={container}>
      <PageIntro
        title="Créditos de las fotos"
        lead="Todas las fotos son reales y vienen de Wikimedia Commons con licencia libre. Ninguna es de las emergencias de la demo: muestran ayuda humanitaria y obras parecidas."
      />
      <ul className={rows}>
        {Object.entries(FOTOS).map(([id, info]) => (
          <li key={id} className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-6 py-5 md:grid-cols-[9rem_minmax(0,1.4fr)_minmax(0,1fr)_auto]">
            <div className="relative h-20 overflow-hidden rounded-2xl bg-piedra md:h-24">
              <Image src={info.src} alt={info.alt} fill sizes="9rem" className="object-cover" style={{ objectPosition: info.focus }} />
            </div>
            <div>
              <p className="text-[16px] font-semibold text-tinta">{info.place}</p>
              <p className="mt-1 text-[14px] leading-snug text-niebla">{info.alt}</p>
            </div>
            <p className="col-span-2 text-[14.5px] text-tinta md:col-span-1">
              {info.author}
              <span className="block text-[13.5px] text-niebla">{info.license}</span>
            </p>
            <a href={info.url} target="_blank" rel="noreferrer" className="col-span-2 text-[14px] font-medium text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta md:col-span-1">
              Ver en Commons
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
