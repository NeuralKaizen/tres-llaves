import type { Metadata } from "next";

import { ElGiro } from "@/components/como-funciona/giro";
import { LlaveCupo } from "@/components/como-funciona/llave-cupo";
import { LlaveDatos } from "@/components/como-funciona/llave-datos";
import { LlaveRecibido } from "@/components/como-funciona/llave-recibido";
import { Portada } from "@/components/como-funciona/portada";
import { Quien } from "@/components/como-funciona/quien";

export const metadata: Metadata = { title: "Cómo funciona" };

/**
 * Cómo funciona, para girar las llaves con las reglas de verdad: Cupo (los topes se mueven con la caja y el reparto),
 * Datos (tres facturas de ejemplo bajo revisión) y Recibido (el SMS de la junta). Después, lo que se revisa antes de
 * girar y quién hace qué. Abre con una foto real y el arca de tres llaves de las cajas reales de la Colonia; cada llave
 * lleva la foto real del momento en que se gira (ninguna es del terremoto de la demo: el crédito dice dónde se tomó).
 */
export default function Page() {
  return (
    <div className="-mb-24">
      <Portada />
      <div className="h-24" aria-hidden />
      <LlaveCupo />
      <LlaveDatos />
      <LlaveRecibido />
      <ElGiro />
      <Quien />
    </div>
  );
}
