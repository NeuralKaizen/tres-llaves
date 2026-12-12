import type { Metadata } from "next";

import { ResumenEmergencia } from "@/components/emergencia/resumen";
import { findEmergencia, type EmergenciaId } from "@/lib/datos";

export async function generateMetadata({ params }: PageProps<"/emergencias/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: findEmergencia(id)?.name ?? "Emergencia" };
}

export default async function Page({ params }: PageProps<"/emergencias/[id]">) {
  const { id } = await params;
  return <ResumenEmergencia id={id as EmergenciaId} />;
}
