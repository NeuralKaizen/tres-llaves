import type { Metadata } from "next";

import { PageIntro } from "@/components/base/seccion";
import { ElGiro } from "@/components/como-funciona/giro";
import { LlaveCupo } from "@/components/como-funciona/llave-cupo";
import { LlaveDatos } from "@/components/como-funciona/llave-datos";
import { LlaveRecibido } from "@/components/como-funciona/llave-recibido";
import { Quien } from "@/components/como-funciona/quien";
import { container } from "@/lib/ui";

export const metadata: Metadata = { title: "Cómo funciona" };

/**
 * Cómo funciona, para girar las llaves con las reglas de verdad: Cupo (los topes se mueven con la caja y el reparto),
 * Datos (tres facturas de ejemplo bajo revisión) y Recibido (el SMS de la junta). Después, lo que se revisa antes de
 * girar y quién hace qué. Abre con el arca de tres llaves de las cajas reales de la Colonia.
 */
export default function Page() {
  return (
    <div className="-mb-24">
      <div className={container}>
        <PageIntro
          title="Ningún peso sale sin sus tres llaves"
          lead="En las cajas reales de la Colonia, la plata se guardaba en un arca de tres llaves, y cada llave la tenía un oficial distinto: nadie abría solo. Tres Llaves hace lo mismo con la plata de una emergencia, con reglas que se revisan antes de asignar y antes de girar. Aquí puedes girarlas tú."
        />
      </div>
      <LlaveCupo />
      <LlaveDatos />
      <LlaveRecibido />
      <ElGiro />
      <Quien />
    </div>
  );
}
