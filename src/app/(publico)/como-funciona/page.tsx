import type { Metadata } from "next";

import { PageIntro } from "@/components/base/seccion";
import { ElGiro } from "@/components/como-funciona/giro";
import { LlavesSeccion } from "@/components/como-funciona/llaves";
import { Quien } from "@/components/como-funciona/quien";
import { container } from "@/lib/ui";

export const metadata: Metadata = { title: "Cómo funciona" };

/** Cómo funciona: las tres llaves con un caso real cada una, lo que pasa antes de girar y quién hace qué. */
export default function Page() {
  return (
    <div className="-mb-24">
      <div className={container}>
        <PageIntro
          title="Ningún peso sale sin sus tres llaves"
          lead="Cupo en el rubro, datos verificados y el recibido de quien recibe. Las reglas se revisan antes de asignar y antes de girar, no después, y el gasto de todos los actores queda en un solo lugar."
        />
      </div>
      <LlavesSeccion />
      <ElGiro />
      <Quien />
    </div>
  );
}
