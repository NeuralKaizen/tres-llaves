import { notFound } from "next/navigation";

import { EmergenciaBand } from "@/components/shell/emergencia-band";
import { EMERGENCIAS, findEmergencia } from "@/lib/datos";

export function generateStaticParams() {
  return EMERGENCIAS.map((emergencia) => ({ id: emergencia.id }));
}

export default async function EmergenciaLayout({ children, params }: LayoutProps<"/emergencias/[id]">) {
  const { id } = await params;
  if (!findEmergencia(id)) notFound();
  return (
    <>
      <EmergenciaBand id={id} />
      {children}
    </>
  );
}
