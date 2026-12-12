import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Empty, PageIntro } from "@/components/base/seccion";
import { PruebaPublica } from "@/components/publico/prueba";
import { isEmergenciaId } from "@/lib/datos";
import { prueba } from "@/lib/publico/prueba";
import { container } from "@/lib/ui";

export const metadata: Metadata = { title: "¿Y si hubiera existido?" };

/** La emergencia que tiene contratos reales en SECOP para probar. */
const CON_DATOS_REALES = "terremoto-2026";

export default async function Page({ params }: PageProps<"/emergencias/[id]/prueba">) {
  const { id } = await params;
  if (!isEmergenciaId(id)) notFound();
  if (id !== CON_DATOS_REALES) {
    return (
      <div className={container}>
        <PageIntro title="¿Y si Tres Llaves hubiera existido?" lead="La prueba se hace con contratos reales de SECOP. Por ahora solo están cargados los del terremoto." />
        <div className="pb-24">
          <Empty title="Esta emergencia no tiene contratos reales cargados">Cambia al terremoto del 10 de agosto en la barra de arriba para ver la prueba.</Empty>
        </div>
      </div>
    );
  }
  return <PruebaPublica datos={prueba()} base={`/emergencias/${id}`} />;
}
