import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ConvocatoriasPublicas } from "@/components/publico/convocatorias";
import { findEmergencia, isEmergenciaId } from "@/lib/datos";

export async function generateMetadata({ params }: PageProps<"/emergencias/[id]/convocatorias">): Promise<Metadata> {
  const { id } = await params;
  const emergencia = findEmergencia(id);
  return { title: emergencia ? `Convocatorias, ${emergencia.name}` : "Convocatorias" };
}

export default async function Page({ params }: PageProps<"/emergencias/[id]/convocatorias">) {
  const { id } = await params;
  if (!isEmergenciaId(id)) notFound();
  return <ConvocatoriasPublicas id={id} />;
}
