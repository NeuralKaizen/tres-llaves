import type { Metadata } from "next";

import { PageIntro } from "@/components/base/seccion";
import { EmergenciasLista } from "@/components/inicio/emergencias-lista";
import { container } from "@/lib/ui";

export const metadata: Metadata = { title: "Emergencias" };

export default function Page() {
  return (
    <div className={container}>
      <PageIntro
        title="Emergencias"
        lead="Las que siguen activas y las que ya se cerraron con su calificación. En cada una ves de dónde salió la plata, en qué se gastó y qué se frenó."
      />
      <EmergenciasLista />
    </div>
  );
}
