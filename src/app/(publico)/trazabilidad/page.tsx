import type { Metadata } from "next";

import { PageIntro } from "@/components/base/seccion";
import { BitacoraSellada } from "@/components/trazabilidad/bitacora-sellada";
import { SigueLaPlata } from "@/components/trazabilidad/sigue-la-plata";
import { container } from "@/lib/ui";

export const metadata: Metadata = { title: "Trazabilidad" };

/**
 * A dónde fue cada peso: «Sigue la plata» con sus cinco pasos (quién la puso, quién la compra, en qué, dónde llega y
 * cómo va) y la bitácora sellada de los giros, que cualquiera puede comprobar.
 */
export default function Page() {
  return (
    <div className="-mb-24">
      <div className={`${container} pb-20`}>
        <PageIntro
          title="Sigue la plata"
          lead="Cada peso del terremoto, desde quién lo puso hasta dónde llegó y si ya se giró. Cada cuadro es de $10 millones: pasa el cursor por uno para ver su pago."
        />
      </div>
      <SigueLaPlata />
      <BitacoraSellada />
    </div>
  );
}
